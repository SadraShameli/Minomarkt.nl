import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';

import { expect, test } from '../fixtures/shop.ts';

const LEGAL = [PageLink.Privacy, PageLink.Cookies] as const;

test('the contents lead to each part under the header', async ({
    page,
    pages,
}) => {
    await page.goto((await pages.chosen(PageLink.Cookies)).address);
    const contents = page.getByRole('navigation', { name: 'Inhoud' });
    const opener = page.getByRole('button', { name: 'Inhoud' });
    if (await opener.isVisible()) {
        await opener.click();
    }
    const link = contents.getByRole('link').nth(2);
    const title = (await link.textContent()) ?? '';
    await link.click();
    const heading = page.getByRole('heading', { exact: true, name: title });
    await expect(heading).toBeInViewport({ ratio: 1 });
    const header = await page.getByRole('banner').boundingBox();
    await expect
        .poll(async () => (await heading.boundingBox())?.y ?? 0)
        .toBeGreaterThan((header?.y ?? 0) + (header?.height ?? 0));
});

test('the privacy page leads to the switches', async ({ page, pages }) => {
    await page.goto((await pages.chosen(PageLink.Privacy)).address);
    const { address } = await pages.chosen(PageLink.Cookies);
    await page.getByRole('link', { name: 'Beheer toestemming' }).click();
    await expect(page).toHaveURL(new RegExp(`${address}#`));
    await expect(page.locator('[data-consent-switches]')).toBeInViewport();
});

test('a fold of the privacy page opens and closes', async ({ page, pages }) => {
    await page.goto((await pages.chosen(PageLink.Privacy)).address);
    const folds = page.locator('[data-fold]');
    const first = folds.first().getByRole('button');
    const second = folds.nth(1).getByRole('button');
    await first.click();
    await second.click();
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(second).toHaveAttribute('aria-expanded', 'true');
    await first.click();
    await expect(first).toHaveAttribute('aria-expanded', 'false');
});

for (const link of LEGAL) {
    test(`the page ${link} prints as a plain document`, async ({
        page,
        pages,
    }) => {
        await page.goto((await pages.chosen(link)).address);
        await page.emulateMedia({ media: 'print' });
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('banner')).toBeHidden();
        await expect(
            page.getByRole('navigation', { name: 'Inhoud' }),
        ).toBeHidden();
        await expect(
            page.getByRole('link', { name: 'Beheer toestemming' }),
        ).toBeHidden();
        const folds = page.locator('[data-fold] [data-slot=accordion-content]');
        await expect(folds).not.toHaveCount(0);
        await expect
            .poll(() =>
                folds.evaluateAll((all) =>
                    Math.min(
                        ...all.map(
                            (fold) => fold.getBoundingClientRect().height,
                        ),
                    ),
                ),
            )
            .toBeGreaterThan(20);
    });
}
