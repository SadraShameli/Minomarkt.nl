import { expect, test } from '../fixtures/shop.ts';
import { dishRecords, InventedAlgolia, State } from './invented-algolia.ts';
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
        page,
    }) => {
        const algolia = new InventedAlgolia(page);
        algolia.state = state;
        await algolia.start();
        const field = new SearchField(page);
        await field.openInHeader();
        await field.input.pressSequentially('kompas');
        await expect(field.result('Pizza Kompas')).toContainText('€ 12,83');
        await expect(field.result('Pizza Kompas').locator('mark')).toHaveText(
            'Kompas',
        );
        expect(algolia.wasAsked('kompas')).toBe(true);
    });
}

test('Algolia is used again as soon as it is back', async ({ page }) => {
    const algolia = new InventedAlgolia(page, [
        ...dishRecords,
        ONLY_AT_ALGOLIA,
    ]);
    algolia.state = State.Off;
    await algolia.start();
    const field = new SearchField(page);
    await field.openInHeader();
    await field.input.fill('kompas');
    await expect(field.result('Pizza Kompas')).toHaveCount(1);
    algolia.state = State.On;
    await field.input.fill('alleen');
    await expect(field.result('Alleen bij Algolia')).toHaveCount(1);
});

test('when both fail it is said, and the page goes on', async ({ page }) => {
    const algolia = new InventedAlgolia(page);
    algolia.state = State.Off;
    await algolia.start();
    const field = new SearchField(page);
    await field.openInHeader();
    await page.route('**/*', async (route) => {
        if ('next-action' in route.request().headers()) {
            await route.abort('failed');
        } else {
            await route.fallback();
        }
    });
    await field.input.fill('kompas');
    await expect(field.spoken).toHaveText(FAILED);
    await expect(field.results).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(field.input).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
