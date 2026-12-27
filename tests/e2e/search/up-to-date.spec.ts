import { randomUUID } from 'node:crypto';

import { mergeTests } from '@playwright/test';

import { test as contentTest } from '../content/content-test.ts';
import {
    expect,
    foundCard,
    LONGEST_FOLLOWING_MS,
    ONE_PROJECT,
    test as dishTest,
    untilSearchShows,
} from './own-dishes.ts';

const LONGEST_FOR_PAGES_MS = 5 * 60_000;
const AT_ONCE = { timeout: 1000 } as const;

const test = mergeTests(contentTest, dishTest);

function ownWord(start: string): string {
    return `${start}${randomUUID().slice(0, 8)}`;
}

test.beforeEach(({}, { project }) => {
    test.skip(
        project.name !== ONE_PROJECT,
        'The changes count for the whole shop, so one browser makes them.',
    );
    test.setTimeout(5 * LONGEST_FOLLOWING_MS);
});

test('a new name and a new price follow within a minute', async ({
    ownDishes,
    page,
}) => {
    const [before, after] = [ownWord('oud'), ownWord('nieuw')];
    const { id } = await ownDishes.make({ name: before });
    await untilSearchShows(page, before, () =>
        expect(foundCard(page, before)).toBeVisible(AT_ONCE),
    );
    await ownDishes.change(id, { price_cents: 888, title: after });
    await untilSearchShows(page, after, async () => {
        await expect(foundCard(page, after)).toBeVisible(AT_ONCE);
        await expect(
            page.getByRole('region', { name: 'Gerechten' }),
        ).toContainText('€8,88', AT_ONCE);
    });
    await page.goto(`/zoeken/?zoek=${before}`);
    await expect(foundCard(page, before)).toHaveCount(0);
});

for (const [way, leave] of [
    ['hidden', { details: { hidden: true } }],
    ['unpublished', { status: 'draft' }],
    ['deleted', null],
] as const) {
    test(`a dish that is ${way} is gone from the search`, async ({
        ownDishes,
        page,
    }) => {
        const name = ownWord('weg');
        const { id } = await ownDishes.make({ name });
        await untilSearchShows(page, name, () =>
            expect(foundCard(page, name)).toBeVisible(AT_ONCE),
        );
        await (leave === null
            ? ownDishes.remove(id)
            : ownDishes.change(id, leave));
        await untilSearchShows(page, name, () =>
            expect(page.getByRole('heading', { level: 1 })).toHaveText(
                `Geen resultaten voor “${name}”`,
                AT_ONCE,
            ),
        );
    });
}

test('a dish that is off stays findable', async ({ ownDishes, page }) => {
    const name = ownWord('uit');
    const { id } = await ownDishes.make({ name });
    await ownDishes.switchOff(id);
    await untilSearchShows(page, name, async () => {
        await expect(foundCard(page, name)).toBeVisible(AT_ONCE);
        await expect(
            page.getByRole('region', { name: 'Gerechten' }),
        ).toContainText('Uitverkocht', AT_ONCE);
    });
});

test('a page follows, and leaves when it goes offline', async ({
    content,
    page,
}) => {
    test.setTimeout(2 * LONGEST_FOR_PAGES_MS + LONGEST_FOLLOWING_MS);
    const title = ownWord('Zoekpagina');
    const { id } = await content.make('pages', {
        _status: 'draft',
        address: title.toLowerCase(),
        title,
    });
    await page.goto(`/zoeken/?zoek=${title}`);
    await expect(foundCard(page, title)).toHaveCount(0);
    await content.change('pages', id, { _status: 'published' });
    await untilSearchShows(
        page,
        title,
        () => expect(foundCard(page, title)).toBeVisible(AT_ONCE),
        LONGEST_FOR_PAGES_MS,
    );
    await content.change('pages', id, { _status: 'draft' });
    await untilSearchShows(
        page,
        title,
        () => expect(foundCard(page, title)).toHaveCount(0, AT_ONCE),
        LONGEST_FOR_PAGES_MS,
    );
});

test('a page with a password is never found', async ({ content, page }) => {
    test.setTimeout(LONGEST_FOR_PAGES_MS + LONGEST_FOLLOWING_MS);
    const [open, closed] = [ownWord('Openpagina'), ownWord('Dichtpagina')];
    await content.make('pages', {
        _status: 'published',
        password: ownWord('woord'),
        title: closed,
    });
    await content.make('pages', { _status: 'published', title: open });
    await untilSearchShows(
        page,
        open,
        () => expect(foundCard(page, open)).toBeVisible(AT_ONCE),
        LONGEST_FOR_PAGES_MS,
    );
    await page.goto(`/zoeken/?zoek=${closed}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(foundCard(page, closed)).toHaveCount(0);
});
