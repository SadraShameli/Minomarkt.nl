import { test as base, expect } from '@playwright/test';

import { CartPage } from './pages/cart-page.ts';
import { CheckoutPage } from './pages/checkout-page.ts';
import { Hand } from './pages/hand.ts';
import { Messages } from './pages/messages.ts';
import { OrderWindow } from './pages/order-window.ts';
import { Scrollbars } from './pages/scrollbars.ts';
import { Shopping } from './pages/shopping.ts';
import { Storefront } from './pages/storefront.ts';
import { TestBank } from './pages/test-bank.ts';
import { needed, SITE, VARIABLE, VISITOR_COOKIE } from './server/run.ts';
import { Catalogue } from './shop/catalogue.ts';

interface Options {
    hasAnsweredCookies: boolean;
}

interface Fixtures extends Options {
    cart: CartPage;
    bank: TestBank;
    checkout: CheckoutPage;
    faults: string[];
    hand: Hand;
    messages: Messages;
    orderWindow: OrderWindow;
    scrollbars: Scrollbars;
    shopping: Shopping;
    storefront: Storefront;
}

interface WorkerFixtures {
    catalogue: Catalogue;
    visitors: Iterator<number, never>;
}

const VISITORS_PER_WORKER = 64;
const MOST_WORKERS = 64;
const SERVER_ERROR = 500;

function* numbersFrom(first: number): Generator<number, never> {
    for (let number = first; ; number++) {
        yield number;
    }
}

export const test = base.extend<Fixtures, WorkerFixtures>({
    bank: async ({ hand, page }, use) => {
        await use(new TestBank(page, hand));
    },
    cart: async ({ catalogue, hand, page }, use) => {
        await use(new CartPage(page, hand, catalogue.pages.cart));
    },
    catalogue: [
        async ({}, use) => {
            await use(Catalogue.stored());
        },
        { scope: 'worker' },
    ],
    checkout: async ({ catalogue, hand, page }, use) => {
        await use(new CheckoutPage(page, hand, catalogue.pages.checkout));
    },
    context: async (
        { catalogue, context, hasAnsweredCookies, visitors },
        use,
    ) => {
        const { cookie, refused } = catalogue.consent;
        await context.addCookies([
            {
                name: VISITOR_COOKIE,
                url: SITE.origin,
                value: String(visitors.next().value),
            },
            ...(hasAnsweredCookies
                ? [{ name: cookie, url: SITE.origin, value: refused }]
                : []),
        ]);
        await use(context);
    },
    faults: [
        async ({ page }, use) => {
            const faults: string[] = [];
            page.on('pageerror', ({ message }) => faults.push(message));
            page.on('response', (response) => {
                if (
                    response.status() >= SERVER_ERROR &&
                    response.url().startsWith(SITE.origin)
                ) {
                    faults.push(
                        `${response.status()} ${new URL(response.url()).pathname}`,
                    );
                }
            });
            await use(faults);
            expect(faults, 'no page or script failed').toEqual([]);
        },
        { auto: true },
    ],
    hand: async ({ hasTouch, page }, use) => {
        await use(new Hand(page, hasTouch));
    },
    hasAnsweredCookies: [true, { option: true }],
    messages: async ({ hand, page }, use) => {
        await use(new Messages(page, hand));
    },
    orderWindow: async ({ hand, page }, use) => {
        await use(new OrderWindow(page, hand));
    },
    proxy: async ({}, use) => {
        await use({ server: needed(VARIABLE.proxy) });
    },
    scrollbars: async ({ page }, use) => {
        await use(new Scrollbars(page));
    },
    shopping: async ({ catalogue, orderWindow, page, storefront }, use) => {
        await use(new Shopping(page, catalogue, storefront, orderWindow));
    },
    storefront: async ({ hand, page }, use) => {
        await use(new Storefront(page, hand));
    },
    visitors: [
        async ({}, use, { workerIndex }) => {
            await use(
                numbersFrom((workerIndex % MOST_WORKERS) * VISITORS_PER_WORKER),
            );
        },
        { scope: 'worker' },
    ],
});

export { expect };
