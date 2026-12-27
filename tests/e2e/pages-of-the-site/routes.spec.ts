import { pages } from '@minomarkt/infra/start-data/data/pages';

import { expect, test } from '../fixtures/shop.ts';

const livePages = pages.filter(
    ({ password, state }) => state.kind === 'published' && password === null,
);
const hiddenPages = pages.filter(({ state }) => state.kind !== 'published');

for (const { address, title } of livePages) {
    test(`the page ${title} stands at ${address}`, async ({ page }) => {
        const answer = await page.goto(address);
        expect(answer?.status()).toBe(200);
        expect(new URL(page.url()).pathname).toBe(address);
        await expect(page.getByRole('main')).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    });
}

for (const { address, state, title } of hiddenPages) {
    test(`the ${state.kind} page ${title} is not there`, async ({ page }) => {
        const answer = await page.goto(address);
        expect(answer?.status()).toBe(404);
        await expect(page.getByText(title)).toHaveCount(0);
    });
}

test('an unknown address answers 404', async ({ page }) => {
    for (const address of [
        '/bestaat-nergens/',
        '/over-ons/niets/',
        '/a/b/c/',
    ]) {
        const answer = await page.request.get(address);
        expect(answer.status(), address).toBe(404);
    }
});

test('the home page has its own title for Google', async ({ page }) => {
    const home = pages.find(({ address }) => address === '/');
    await page.goto('/');
    await expect(page).toHaveTitle(home?.searchTitle ?? '');
});
