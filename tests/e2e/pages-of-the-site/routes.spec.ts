import { expect, test } from '../fixtures/shop.ts';
import { readPublicPages } from './page-addresses.ts';

const MOST_HIDDEN = 5;

test('a page of every kind stands at its own address', async ({
    page,
    pages,
}) => {
    test.slow();
    for (const { address, name } of await readPublicPages(pages)) {
        await test.step(name, async () => {
            const answer = await page.goto(address);
            expect(answer?.status(), address).toBe(200);
            const { pathname, search } = new URL(page.url());
            expect(`${pathname}${search}`).toBe(address);
            await expect(page.getByRole('main')).toHaveCount(1);
        });
    }
});

test('a page that is not published is not there', async ({ page, pages }) => {
    const hidden = (await pages.all()).filter(
        ({ address, isPublished }) => !isPublished && address !== '//',
    );
    for (const { address } of hidden.slice(0, MOST_HIDDEN)) {
        const answer = await page.request.get(address);
        expect(answer.status(), address).toBe(404);
    }
});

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
