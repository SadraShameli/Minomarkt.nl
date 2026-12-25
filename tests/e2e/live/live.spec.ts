import { test as base } from '@playwright/test';

import { CheckoutPage } from '../pages/checkout-page.ts';
import { Hand } from '../pages/hand.ts';
import { OrderWindow } from '../pages/order-window.ts';
import { Storefront } from '../pages/storefront.ts';
import { Lock } from './lock.ts';
import { MAIN_PAGES, opensCleanly, reachesTheCheckout } from './round.ts';

const SHOP = 'https://minomarkt.nl';
const REFUSED_COOKIES = {
    name: 'mino_consent',
    url: SHOP,
    value: '1',
} as const;

const test = base.extend<{ lock: Lock }>({
    lock: [
        async ({ context }, use) => {
            await context.addCookies([REFUSED_COOKIES]);
            await use(await Lock.on(context, SHOP));
        },
        { auto: true },
    ],
});

for (const path of MAIN_PAGES) {
    test(`${path} opens without errors`, async ({ lock, page }) => {
        await opensCleanly(page, lock, path);
    });
}

test('a dish reaches the checkout, which offers every way to pay', async ({
    hasTouch,
    page,
}) => {
    const hand = new Hand(page, hasTouch);
    await reachesTheCheckout(page, {
        checkout: new CheckoutPage(page, hand, '/afrekenen/'),
        orderWindow: new OrderWindow(page, hand),
        storefront: new Storefront(page, hand),
    });
});
