import {
    type ContentRecord,
    refusalOf,
    siteAddress,
} from '../pages/content.ts';
import { expect, ownName, test } from './content-test.ts';

const GONE_DISH = 'prod_verdwenen';
const PLANNED_WITHIN_MS = 180_000;
const SOON_MS = 120_000;

const DAY_IN_WORDS = new Intl.DateTimeFormat('nl-NL', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
});
const TIME = new Intl.DateTimeFormat('nl-NL', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Amsterdam',
});

function pathOf({ address }: ContentRecord): string {
    return `/${String(address)}/`;
}

test('a draft changes nothing for visitors', async ({
    content,
    newVisitor,
}) => {
    const title = ownName('Zoals het was');
    const made = await content.make('pages', { _status: 'published', title });
    const visitor = await newVisitor();
    await visitor.goto(siteAddress(pathOf(made)));
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(title);

    await content.open(`/collections/pages/${made.id}`);
    const { page } = content;
    await page.locator('#field-title').fill('Nog een concept');
    await page.locator('#action-save-draft').click();
    await expect(page.locator('#action-save-draft')).toBeDisabled();

    await visitor.reload();
    await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(title);
});

test('a planned page goes live by itself', async ({ content, newVisitor }) => {
    test.setTimeout(PLANNED_WITHIN_MS + 60_000);
    const title = ownName('Voor straks');
    const made = await content.make('pages', { _status: 'draft', title });
    const visitor = await newVisitor();
    const statusForVisitor = async () =>
        (await visitor.request.get(siteAddress(pathOf(made)))).status();
    expect(await statusForVisitor()).toBe(404);

    await content.open(`/collections/pages/${made.id}`);
    const { page } = content;
    await page.locator('#action-save-popup button').click();
    await page
        .getByRole('button', { name: 'Publicatie plannen' })
        .press('Enter');
    const panel = page
        .locator('.drawer')
        .filter({ has: page.locator('#scheduled-publish-save') });
    const moment = new Date(Date.now() + SOON_MS);
    await panel
        .locator('.react-datepicker__input-container input')
        .fill(`${DAY_IN_WORDS.format(moment)} ${TIME.format(moment)}`);
    await page.keyboard.press('Enter');
    await panel.locator('#scheduled-publish-save').click();
    await expect(
        panel.getByText('Geen aankomende evenementen gepland.'),
    ).toBeHidden();
    await expect
        .poll(statusForVisitor, {
            intervals: [5000],
            timeout: PLANNED_WITHIN_MS,
        })
        .toBe(200);
});

test('an earlier version comes back, and the newer one is kept', async ({
    content,
}) => {
    const [before, after] = [ownName('Eerst'), ownName('Daarna')];
    const { id } = await content.make('pages', {
        _status: 'published',
        title: before,
    });
    await content.change('pages', id, { _status: 'published', title: after });
    const readVersions = async () => {
        const answer = await content.ask(
            'GET',
            `/pages/versions?where[parent][equals]=${id}&sort=-updatedAt`,
        );
        const { docs } = (await answer.json()) as {
            docs: { id: number; version: { title: string } }[];
        };
        return docs;
    };
    const old = (await readVersions()).find(
        ({ version }) => version.title === before,
    );
    await content.open(`/collections/pages/${id}/versions/${old?.id}`);
    const { page } = content;
    const agree = page
        .getByRole('dialog')
        .getByRole('button', { name: /Bevestig/ });
    await expect(async () => {
        await page
            .getByRole('button', { name: /^Herstel/ })
            .first()
            .click({ timeout: 1000 });
        await expect(agree).toBeVisible({ timeout: 1000 });
    }).toPass();
    await agree.click();
    await expect
        .poll(async () => (await content.find('pages', 'id', `${id}`)).title)
        .toBe(before);
    const titles = (await readVersions()).map(({ version }) => version.title);
    expect(titles).toContain(after);
});

test('a closed page gives nothing of its content', async ({
    content,
    newVisitor,
}) => {
    const secret = ownName('Alleen voor wie het weet');
    const password = ownName('woord').replace(' ', '-');
    const made = await content.make('pages', {
        _status: 'published',
        blocks: [{ blockType: 'ordering-facts', title: secret }],
        password,
        title: ownName('Besloten'),
    });
    const visitor = await newVisitor();
    const answer = await visitor.goto(siteAddress(pathOf(made)));
    expect(answer?.status()).toBe(200);
    const sent = (await answer?.text()) ?? '';
    expect(sent).not.toContain(secret);
    expect(sent).not.toContain(password);
    await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute(
        'content',
        /noindex/,
    );
});

test('a dish that is gone is named to the owner and hidden from visitors', async ({
    content,
    newVisitor,
}) => {
    const title = ownName('Met een verdwenen gerecht');
    const made = await content.make('pages', {
        _status: 'published',
        blocks: [
            {
                blockType: 'product-selection',
                dishes: [GONE_DISH],
                title: 'Om mee te beginnen',
            },
        ],
        title,
    });
    const visitor = await newVisitor();
    const answer = await visitor.goto(siteAddress(pathOf(made)));
    expect(answer?.status()).toBe(200);
    await expect(visitor.getByText(GONE_DISH)).toHaveCount(0);

    await content.open('');
    const { page } = content;
    await page.getByRole('link', { exact: true, name: title }).click();
    await expect(page.getByText('Bestaat niet meer').first()).toBeVisible();
    await expect(
        page.getByText('Een van je keuzes bestaat niet meer in de webshop.'),
    ).toBeVisible();
});

test('a copy gets its own address', async ({ content }) => {
    const title = ownName('Origineel');
    const made = await content.make('pages', { _status: 'published', title });
    const answer = await content.ask('POST', `/pages/${made.id}/duplicate`, {});
    const { doc } = (await answer.json()) as {
        doc: { _status: string; address: string; id: number };
    };
    expect(doc.address).toBe(`${String(made.address)}-kopie`);
    expect(doc.id).not.toBe(made.id);
    await content.ask('DELETE', `/pages/${doc.id}`);
});

test('the site follows the order of the questions', async ({
    content,
    newVisitor,
}) => {
    test.setTimeout(120_000);
    const group = await content.make('question-groups', {
        name: ownName('Groep'),
    });
    const names = [ownName('Eerste vraag'), ownName('Tweede vraag')];
    const questions = [];
    for (const question of names) {
        questions.push(
            await content.make('questions', {
                _status: 'published',
                answer: {
                    root: {
                        children: [
                            {
                                children: [
                                    { text: 'Ja.', type: 'text', version: 1 },
                                ],
                                direction: null,
                                format: '',
                                indent: 0,
                                type: 'paragraph',
                                version: 1,
                            },
                        ],
                        direction: null,
                        format: '',
                        indent: 0,
                        type: 'root',
                        version: 1,
                    },
                },
                group: group.id,
                question,
            }),
        );
    }
    const made = await content.make('pages', {
        _status: 'published',
        blocks: [
            {
                blockType: 'accordion',
                chooseQuestions: false,
                groups: [group.id],
                title: 'Vragen',
                useQuestions: true,
            },
        ],
        title: ownName('Vragen'),
    });
    const visitor = await newVisitor();
    const readOrder = async () => {
        await visitor.goto(siteAddress(pathOf(made)));
        const text = await visitor.getByRole('main').innerText();
        return names
            .filter((name) => text.includes(name))
            .toSorted((one, other) => text.indexOf(one) - text.indexOf(other));
    };
    await expect.poll(readOrder).toEqual(names);
    const [first, second] = questions;
    const moved = await content.ask('POST', '/reorder', {
        collectionSlug: 'questions',
        docsToMove: [second?.id],
        newKeyWillBe: 'less',
        orderableFieldName: '_order',
        target: { id: first?.id, key: first?._order },
    });
    expect(moved.status()).toBe(200);
    await expect
        .poll(readOrder, { timeout: 90_000 })
        .toEqual(names.toReversed());
});

test('an address that is taken names the page that has it', async ({
    content,
}) => {
    const title = ownName('Van mij');
    const { address } = await content.make('pages', {
        _status: 'published',
        title,
    });
    for (const [wanted, reason] of [
        [address, `"${title}" heeft dit adres al.`],
        ['gerecht', 'De webshop gebruikt "gerecht" zelf.'],
        ['kennisbank/iets', 'staan alleen artikelen'],
    ]) {
        const answer = await content.ask('POST', '/pages', {
            _status: 'published',
            address: wanted,
            title: ownName('Ook'),
        });
        expect(answer.status()).toBe(400);
        expect(await refusalOf(answer)).toContain(String(reason));
    }
});
