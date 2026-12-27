import type { Page } from '@playwright/test';

import { hasMoved, openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';

const NEXT = '/contact/';
const LEFT = ['/', '/menu/', '/producten/', '/winkelmandje/'] as const;
const PARTS = [
    'html',
    'body',
    'header',
    'main',
    'footer',
    '[data-messages-above=bar]',
] as const;

test.use({ contextOptions: { reducedMotion: 'reduce' } });

function looksOf(page: Page) {
    return page.evaluate(
        (parts) =>
            parts.map((part) => {
                const element = document.querySelector(part);
                if (element === null) {
                    return { part };
                }
                const {
                    backgroundColor,
                    display,
                    fontFamily,
                    marginTop,
                    paddingBottom,
                    paddingTop,
                } = getComputedStyle(element);
                return {
                    backgroundColor,
                    display,
                    fontFamily,
                    marginTop,
                    paddingBottom,
                    paddingTop,
                    part,
                };
            }),
        PARTS,
    );
}

for (const address of LEFT) {
    test(`nothing of the look of ${address} stays on the next page`, async ({
        context,
        page,
    }) => {
        await chooseBefore(context, NOTHING);
        await openReady(page, NEXT);
        await hasMoved(page);
        const right = await looksOf(page);

        await openReady(page, address);
        await page.evaluate(() => Reflect.set(window, 'isSameLoad', true));
        await page
            .getByRole('contentinfo')
            .locator(`a[href="${NEXT}"]`)
            .filter({ visible: true })
            .first()
            .click();
        await expect(page).toHaveURL(NEXT);
        await expect.poll(() => looksOf(page)).toEqual(right);
        expect(
            await page.evaluate(
                () => Reflect.get(window, 'isSameLoad') === true,
            ),
        ).toBe(true);
    });
}
