import { randomUUID } from 'node:crypto';

import type { Page } from '@playwright/test';
import { z } from 'zod';

import { expect, test } from '../content/content-test.ts';
import type { ContentAdmin } from '../pages/content.ts';
import { ONE_PROJECT, packagePage } from './shop-data.ts';

const StoredPage = z.object({
    googleText: z.unknown().optional(),
    photoOfPackage: z.unknown().optional(),
    text: z.unknown().optional(),
    title: z.unknown().optional(),
});

const PACKAGES_PAGE = '/globals/packages-page';
const USUAL_TITLE = 'Pakketten en maaltijddeals';
const LOOK_AGAIN_MS = 5000;

async function publishBlock(
    content: ContentAdmin,
    block: object,
): Promise<string> {
    const address = `verzonnen-blok-${randomUUID().slice(0, 8)}`;
    await content.make('pages', {
        _status: 'published',
        address,
        blocks: [block],
        title: 'Verzonnen blok',
    });
    return `/${address}/`;
}

function block(page: Page) {
    return page.getByRole('main').locator('[data-slot=block]');
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The content belongs to the whole shop, so one browser changes it.',
    );
});

test('chosen dishes stand in their order, without the ones that are off', async ({
    content,
    make,
    menu,
    page,
}) => {
    test.slow();
    const first = await menu.dish({ place: 1 });
    const second = await menu.dish();
    const hidden = await make.dish();
    const soldOut = await make.dish();
    await make.stock(soldOut.id, { number: 0 });
    await menu.shown(soldOut);
    const address = await publishBlock(content, {
        anchor: 'lekker',
        blockType: 'product-selection',
        button: {
            kind: 'own_address',
            look: 'link',
            text: 'Kijk verder',
            url: '/menu/',
        },
        dishes: [first, soldOut, { id: 'verdwenen' }, hidden, second].map(
            ({ id }) => id,
        ),
        text: 'Verzonnen tekst onder de kop.',
        title: 'Vandaag gekozen',
    });
    await page.goto(address);
    await expect(block(page).getByRole('heading', { level: 2 })).toHaveText(
        'Vandaag gekozen',
    );
    await expect(block(page)).toContainText('Verzonnen tekst onder de kop.');
    await expect(block(page).getByRole('heading', { level: 3 })).toHaveText([
        first.name,
        second.name,
    ]);
    await expect(
        block(page).getByRole('link', { name: 'Kijk verder' }),
    ).toHaveAttribute('href', '/menu/');
    await expect(page.locator('#lekker')).toHaveCount(1);
});

test('chosen packages stand in their order, and all without a choice', async ({
    content,
    menu,
    page,
}) => {
    const { packages } = await menu.read();
    const first = await menu.package();
    const second = packages.find(
        ({ available, id }) => available && id !== first.id,
    );
    if (second === undefined) {
        throw new Error('The menu needs two packages.');
    }
    await page.goto(
        await publishBlock(content, {
            blockType: 'bundle',
            packages: [second.id, first.id],
            title: 'Samen eten',
        }),
    );
    await expect(block(page).getByRole('heading', { level: 3 })).toHaveText([
        second.name,
        first.name,
    ]);
    await expect(
        block(page).getByRole('link', { name: 'Bekijk alle pakketten' }),
    ).toHaveAttribute('href', '/pakketten/');

    await page.goto(
        await publishBlock(content, {
            blockType: 'bundle',
            title: 'Alles samen',
        }),
    );
    for (const { name } of [first, second]) {
        await expect(
            block(page).getByRole('heading', { exact: true, level: 3, name }),
        ).toHaveCount(1);
    }
});

test('staff read that a chosen dish no longer exists', async ({
    content,
    ownerPage,
}) => {
    await publishBlock(content, {
        blockType: 'product-selection',
        dishes: ['verdwenen'],
        title: 'Met een oud gerecht',
    });
    await content.open('');
    await expect(
        ownerPage.getByRole('heading', {
            name: 'Hier staat iets dat niet meer bestaat',
        }),
    ).toBeVisible();
});

test('the packages page shows the four fields of the owner', async ({
    content,
    menu,
    page,
}) => {
    test.slow();
    const answer = await content.ask('GET', `${PACKAGES_PAGE}?depth=0`);
    const { googleText, photoOfPackage, text, title } = StoredPage.parse(
        await answer.json(),
    );
    const pack = (await menu.read()).packages.find(
        ({ photo }) => photo !== null,
    );
    if (pack === undefined) {
        throw new Error('No package has a photo.');
    }
    const mark = randomUUID().slice(0, 8);
    const save = async (fields: Record<string, unknown>): Promise<void> => {
        const saved = await content.ask('POST', PACKAGES_PAGE, {
            ...fields,
            _status: 'published',
        });
        expect(saved.status(), await saved.text()).toBe(200);
    };
    const heading = page.getByRole('heading', { level: 1 });
    const lookUntil = (words: string): Promise<void> =>
        expect(async () => {
            await page.goto('/pakketten/');
            await expect(heading).toHaveText(words, {
                timeout: LOOK_AGAIN_MS,
            });
        }).toPass();
    try {
        await save({
            googleText: `Verzonnen omschrijving ${mark}`,
            photoOfPackage: pack.id,
            text: `Verzonnen tekst ${mark}`,
            title: `Pakketten ${mark}`,
        });
        await lookUntil(`Pakketten ${mark}`);
        await expect(page.getByText(`Verzonnen tekst ${mark}`)).toBeVisible();
        await expect(page.locator('meta[name="description"]')).toHaveAttribute(
            'content',
            `Verzonnen omschrijving ${mark}`,
        );
        const opening = page.locator('[data-slot=panels] > section').first();
        const shownPhoto = await opening
            .getByRole('img')
            .first()
            .getAttribute('src');
        await page.goto(packagePage(pack));
        await expect(opening.getByRole('img').first()).toHaveAttribute(
            'src',
            /./,
        );
        const own = await opening.getByRole('img').first().getAttribute('src');
        const fileIn = (address: string | null) =>
            new URL(
                address ?? '',
                'https://site.example.test',
            ).searchParams.get('url');
        expect(fileIn(shownPhoto)).toBe(fileIn(own));

        await save({
            googleText: '',
            photoOfPackage: null,
            text: '',
            title: '',
        });
        await lookUntil(USUAL_TITLE);
        await expect(
            page.getByText('samen in één voordelige bestelling'),
        ).toBeVisible();
        await expect(opening.getByRole('img')).toHaveCount(0);
    } finally {
        await save({ googleText, photoOfPackage, text, title });
    }
});
