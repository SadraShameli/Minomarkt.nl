import type { Locator, Page } from '@playwright/test';

import { CheckoutPage, Way } from '../checkout/checkout-page.ts';
import { OrderPage } from '../checkout/order-page.ts';
import { openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';

const SLOWLY = 0.05;
const ROOM = 160;
const MOVING = /^(?:entering|opening)$/;
const CARD = 'xpath=ancestor::*[@data-enter="card"][1]';

async function slowDown(page: Page): Promise<void> {
    const session = await page.context().newCDPSession(page);
    await session.send('Animation.enable');
    await session.send('Animation.setPlaybackRate', { playbackRate: SLOWLY });
}

async function centreOf(part: Locator) {
    const box = await part.boundingBox();
    if (box === null) {
        throw new Error('The part has no place on the page.');
    }
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function holdDown(
    page: Page,
    point: { readonly x: number; readonly y: number },
    hasTouch: boolean,
): Promise<() => Promise<unknown>> {
    if (!hasTouch) {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
        return () => page.mouse.up();
    }
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
        touchPoints: [point],
        type: 'touchStart',
    });
    return () =>
        session.send('Input.dispatchTouchEvent', {
            touchPoints: [],
            type: 'touchEnd',
        });
}

async function pressWhileMoving(
    page: Page,
    part: Locator,
    hasTouch: boolean,
): Promise<void> {
    await part.evaluate((element) => {
        element.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
    await expect(part.locator(CARD)).toHaveAttribute('data-entered', MOVING);
    const { x, y } = await centreOf(part);
    await (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
}

test.beforeEach(async ({ context }) => {
    await chooseBefore(context, NOTHING);
});

test.describe('a press on a card that still comes in', () => {
    let checkout: CheckoutPage;

    test.beforeEach(async ({ menu, page }) => {
        checkout = new CheckoutPage(page);
        await checkout.order(await menu.dish());
        await slowDown(page);
        await openReady(page, '/afrekenen/');
    });

    for (const way of [Way.Cash, Way.Ideal]) {
        test(`chooses ${way}`, async ({ hasTouch, page }) => {
            const chosen = checkout.ways.getByRole('radio', { name: way });
            if (way === Way.Ideal) {
                await checkout.ways
                    .getByRole('radio', { name: Way.Cash })
                    .press('Space');
                await expect(chosen).not.toBeChecked();
                await page.reload();
                await expect(chosen).not.toBeChecked();
            }
            await pressWhileMoving(page, chosen, hasTouch);
            await expect(chosen).toBeChecked();
        });
    }

    test('chooses a day and a time', async ({ hasTouch, page }) => {
        const day = checkout.days.getByRole('radio').nth(1);
        await pressWhileMoving(page, day, hasTouch);
        await expect(day).toBeChecked();
        await pressWhileMoving(page, checkout.time, hasTouch);
        await expect(checkout.time.locator('option:checked')).toBeVisible();
        const before = await checkout.time.inputValue();
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(checkout.time).not.toHaveValue(before);
    });

    test('sends the order form', async ({ hasTouch, page }) => {
        await expect(checkout.firstName).toHaveValue('');
        await pressWhileMoving(page, checkout.submit, hasTouch);
        await expect(checkout.firstName).toBeFocused();
        await expect(checkout.firstName).toHaveAttribute(
            'aria-invalid',
            'true',
        );
    });

    test('shows the card at once for the keyboard', async ({ page }) => {
        const card = checkout.ways.locator(CARD);
        await checkout.ways.evaluate((element) => {
            element.scrollIntoView({ behavior: 'instant', block: 'center' });
        });
        await expect(card).toHaveAttribute('data-entered', MOVING);
        await page.keyboard.press('Shift');
        await checkout.ways.getByRole('radio').first().focus();
        await expect(card).toHaveCSS('opacity', '1');
        await expect(card).toHaveCSS('translate', 'none');
    });

    test('lands when something appears above it before the release', async ({
        hasTouch,
        page,
    }) => {
        const cash = checkout.ways.getByRole('radio', { name: Way.Cash });
        await cash.evaluate((element) => {
            element.scrollIntoView({ behavior: 'instant', block: 'center' });
        });
        await expect(cash.locator(CARD)).toHaveAttribute(
            'data-entered',
            MOVING,
        );
        const { x, y } = await centreOf(cash);
        const letGo = await holdDown(page, { x, y }, hasTouch);
        await checkout.ways.evaluate((element, height) => {
            const notice = document.createElement('div');
            notice.style.height = `${height}px`;
            element.prepend(notice);
        }, ROOM);
        await letGo();
        await expect(cash).toBeChecked();
    });
});

test('a link in a card of the order page opens while the card comes in', async ({
    hasTouch,
    page,
    store,
}) => {
    const order = new OrderPage(page);
    const placed = await store.order();
    await slowDown(page);
    await openReady(page, placed.address);
    const contact = order.link('Contact');
    await pressWhileMoving(page, contact, hasTouch);
    await page.waitForURL('**/contact/');
});
