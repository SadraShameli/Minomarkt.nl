import { Locale } from '@minomarkt/shared/values/locale';
import { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';
import { messagesIn } from '@minomarkt/web/src/lib/i18n/messages/index';
import type { Page } from '@playwright/test';

import { expectAccessible } from '../fixtures/accessibility.ts';
import { expect, test } from '../fixtures/shop.ts';
import { expectNothingSideways } from '../fixtures/sideways.ts';
import { chooseBefore, NOTHING, noticeOf } from '../measuring/visit.ts';
import { dishPage } from '../menu/shop-data.ts';
import { openIn, putInCart, readKindsOfPage } from './in-language.ts';

const LONGEST_MS = 600_000;
const SMALLEST_PHONE = { height: 568, width: 320 };

async function middleOf(page: Page, selector: string): Promise<number> {
    const box = await page.locator(selector).first().boundingBox();
    if (box === null) {
        throw new Error(`${selector} is not on the page.`);
    }
    return box.x + box.width / 2;
}

for (const locale of [Locale.Arabic, Locale.Persian]) {
    const { checkout, frame } = messagesIn(locale);

    test.describe(`from right to left in ${locale}`, () => {
        test.beforeEach(async ({ context }) => {
            test.setTimeout(LONGEST_MS);
            await chooseBefore(context, NOTHING);
        });

        test('nothing sticks out on the smallest phone', async ({
            menu,
            page,
            pages,
        }) => {
            await page.setViewportSize(SMALLEST_PHONE);
            for (const { address } of await readKindsOfPage(menu, pages)) {
                await test.step(address, async () => {
                    await openIn(page, locale, address);
                    await expectNothingSideways(page);
                });
            }
        });

        test('every kind of page is for everybody', async ({
            menu,
            page,
            pages,
        }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' });
            for (const { address } of await readKindsOfPage(menu, pages)) {
                await test.step(address, async () => {
                    await openIn(page, locale, address);
                    await expectAccessible(page);
                });
            }
        });

        test('the header begins at the right', async ({ page }) => {
            await openIn(page, locale, '/contact/');
            const middle = (page.viewportSize()?.width ?? 0) / 2;
            expect(
                await middleOf(page, `header a[href="/${locale}"]`),
            ).toBeGreaterThan(middle);
        });

        test('the phone menu opens and fits', async ({ page }) => {
            await page.setViewportSize(SMALLEST_PHONE);
            await openIn(page, locale, '/contact/');
            await page
                .getByRole('banner')
                .getByRole('button', { exact: true, name: frame.menu })
                .click();
            const menu = page.getByRole('dialog', { name: frame.menu });
            await expect(menu).toBeVisible();
            await menu.locator('button[aria-expanded]').first().click();
            await expectNothingSideways(page);
            await expectAccessible(page, { within: '[role=dialog]' });
        });

        test('a carousel goes on to the left', async ({ page, pages }) => {
            const { address } = await pages.chosen(PageLink.Shop);
            await openIn(page, locale, address);
            const row = page.locator('[data-slot=carousel-content]').first();
            await row.scrollIntoViewIfNeeded();
            const [first, second] = await Promise.all([
                row.locator('[data-slot=carousel-item]').first().boundingBox(),
                row.locator('[data-slot=carousel-item]').nth(1).boundingBox(),
            ]);
            expect(second?.x ?? 0).toBeLessThan(first?.x ?? 0);
        });

        test('the cart, the checkout and an order fit', async ({
            menu,
            page,
            store,
        }) => {
            await page.setViewportSize(SMALLEST_PHONE);
            await putInCart(page, locale, await menu.dish());
            await openIn(page, locale, '/winkelmandje/');
            await expectNothingSideways(page);
            await openIn(page, locale, '/afrekenen/');
            const days = page
                .getByRole('form', { name: checkout.title })
                .getByRole('radiogroup', {
                    name: new RegExp(checkout.pickup.day),
                })
                .locator('label');
            await expect(days.first()).toBeVisible();
            const [today, tomorrow] = await Promise.all([
                days.first().boundingBox(),
                days.nth(1).boundingBox(),
            ]);
            expect(tomorrow?.x ?? 0).toBeLessThan(today?.x ?? 0);
            await expectNothingSideways(page);
            await openIn(page, locale, (await store.order()).address);
            await expectNothingSideways(page);
        });

        test('the window of a dish fits', async ({ menu, page }) => {
            await page.setViewportSize(SMALLEST_PHONE);
            const { dish } = await menu.dishWithChoice();
            await openIn(page, locale, dishPage(dish));
            await page
                .getByRole('main')
                .getByRole('button', {
                    name: new RegExp(
                        `^${messagesIn(locale).common.order.action}`,
                    ),
                })
                .filter({ visible: true })
                .first()
                .click();
            await expect(
                page.getByRole('dialog').locator('button[type=submit]'),
            ).toBeVisible();
            await expectNothingSideways(page);
        });
    });

    test(`the cookie notice fits in ${locale}`, async ({ page }) => {
        await page.setViewportSize(SMALLEST_PHONE);
        await openIn(page, locale, '/contact/');
        await expect(noticeOf(page)).toBeVisible();
        await expectNothingSideways(page);
    });
}
