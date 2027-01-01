import type { Locator, Page } from '@playwright/test';

import { CheckoutPage, Way } from '../checkout/checkout-page.ts';
import { openReady } from '../fixtures/ready.ts';
import { expect, test } from '../fixtures/shop.ts';
import { chooseBefore, NOTHING } from '../measuring/visit.ts';

const ROOM = 160;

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

test.beforeEach(async ({ context }) => {
    await chooseBefore(context, NOTHING);
});

test('a press lands when something appears above it before the release', async ({
    hasTouch,
    menu,
    page,
}) => {
    const checkout = new CheckoutPage(page);
    await checkout.order(await menu.dish());
    await openReady(page, '/afrekenen/');
    const cash = checkout.ways.getByRole('radio', { name: Way.Cash });
    await cash.evaluate((element) => {
        element.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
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
