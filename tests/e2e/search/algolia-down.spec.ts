import { amountText } from '@minomarkt/shared/amounts';

import { searchWordOf } from '../fixtures/found-menu.ts';
import { expect, test } from '../fixtures/shop.ts';
import { InventedAlgolia, State, toRecords } from './invented-algolia.ts';
import { FAILED, SearchField } from './search-field.ts';

const ONLY_AT_ALGOLIA = {
    excerpt: '',
    group: 'products',
    image: null,
    objectID: 'alleen-daar',
    title: 'Alleen bij Algolia',
    url: '/product/alleen-daar/',
} as const;

for (const state of [State.Off, State.Silent]) {
    test(`our own search answers when Algolia is ${state}`, async ({
        menu,
        page,
    }) => {
        const dish = await menu.dish();
        const word = searchWordOf(dish);
        const algolia = new InventedAlgolia(
            page,
            toRecords(await menu.listed()),
        );
        algolia.state = state;
        await algolia.start();
        const field = new SearchField(page);
        await field.openInHeader();
        await field.input.pressSequentially(word);
        const found = field.result(dish.name).first();
        await expect(found).toContainText(amountText(dish.priceCents ?? 0));
        await expect(found.locator('mark').first()).toHaveText(
            new RegExp(word, 'i'),
        );
        expect(algolia.wasAsked(word)).toBe(true);
    });
}

test('Algolia is used again as soon as it is back', async ({ menu, page }) => {
    const algolia = new InventedAlgolia(page, [
        ...toRecords(await menu.listed()),
        ONLY_AT_ALGOLIA,
    ]);
    algolia.state = State.Off;
    await algolia.start();
    const field = new SearchField(page);
    await field.openInHeader();
    const dish = await menu.dish();
    await field.input.fill(searchWordOf(dish));
    await expect(field.result(dish.name).first()).toBeVisible();
    algolia.state = State.On;
    await field.input.fill('alleen');
    await expect(field.result('Alleen bij Algolia')).toHaveCount(1);
});

test('when both fail it is said, and the page goes on', async ({ page }) => {
    const algolia = new InventedAlgolia(page, []);
    algolia.state = State.Off;
    await algolia.start();
    const field = new SearchField(page);
    await field.openInHeader();
    await page.route('**/*', async (route) => {
        await ('next-action' in route.request().headers()
            ? route.abort('failed')
            : route.fallback());
    });
    await field.input.fill('pizza');
    await expect(field.spoken).toHaveText(FAILED);
    await expect(field.results).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(field.input).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
