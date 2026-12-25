import { test as base, expect } from '@playwright/test';

import { Bar, BottomBar } from './pages/bottom-bar.ts';
import { CartPage } from './pages/cart-page.ts';
import { CheckoutPage } from './pages/checkout-page.ts';
import { Hand } from './pages/hand.ts';
import { HomeOpening } from './pages/home-opening.ts';
import { Messages } from './pages/messages.ts';
import { OldFaults } from './pages/old-faults.ts';
import { OrderWindow } from './pages/order-window.ts';
import { Scrollbars } from './pages/scrollbars.ts';
import { Sheets } from './pages/sheets.ts';
import { Shopping } from './pages/shopping.ts';
import { SlidingCards } from './pages/sliding-cards.ts';
import { Storefront } from './pages/storefront.ts';
import { TestBank } from './pages/test-bank.ts';
import { RunNotes } from './server/run-notes.ts';
import { needed, PROXY_VARIABLE, SITE, VISITOR_COOKIE } from './server/run.ts';
import { Catalogue } from './shop/catalogue.ts';
import { Google } from './shop/google.ts';

interface Options {
    hasAnsweredCookies: boolean;
}

interface Fixtures extends Options {
    bank: TestBank;
    cart: CartPage;
    cartBar: BottomBar;
    checkout: CheckoutPage;
    faults: string[];
    google: Google;
    hand: Hand;
    messages: Messages;
    oldFaults: OldFaults;
    opening: HomeOpening;
    orderBar: BottomBar;
    orderWindow: OrderWindow;
    scrollbars: Scrollbars;
    sheets: Sheets;
    shopping: Shopping;
    slidingCards: SlidingCards;
    storefront: Storefront;
    visitor: number;
}

interface WorkerFixtures {
    catalogue: Catalogue;
    visitors: Iterator<number, never>;
}

const VISITORS_PER_WORKER = 256;
const MOST_WORKERS = 16;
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
    cartBar: async ({ page }, use) => {
        await use(new BottomBar(page, Bar.Cart));
    },
    catalogue: [
        async ({}, use) => {
            await use(Catalogue.stored());
        },
        { scope: 'worker' },
    ],
    checkout: async ({ catalogue, hand, page, visitor }, use) => {
        await use(
            new CheckoutPage(page, hand, catalogue.pages.checkout, visitor),
        );
    },
    context: async (
        { catalogue, context, hasAnsweredCookies, visitor },
        use,
    ) => {
        const { cookie, refused } = catalogue.consent;
        await context.addCookies([
            {
                name: VISITOR_COOKIE,
                url: SITE.origin,
                value: String(visitor),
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
            page.on('requestfinished', (request) => {
                RunNotes.answered(
                    request.url(),
                    request.timing().responseStart,
                );
            });
            await use(faults);
            expect(faults, 'no page or script failed').toEqual([]);
        },
        { auto: true },
    ],
    google: async ({ context, visitor }, use) => {
        await use(await Google.standIn(context, visitor));
    },
    hand: async ({ hasTouch, page }, use) => {
        await use(new Hand(page, hasTouch));
    },
    hasAnsweredCookies: [true, { option: true }],
    messages: async ({ hand, page }, use) => {
        await use(new Messages(page, hand));
    },
    oldFaults: async ({ page }, use) => {
        await use(new OldFaults(page));
    },
    opening: async ({ hand, page }, use) => {
        await use(new HomeOpening(page, hand));
    },
    orderBar: async ({ page }, use) => {
        await use(new BottomBar(page, Bar.Order));
    },
    orderWindow: async ({ hand, page }, use) => {
        await use(new OrderWindow(page, hand));
    },
    proxy: async ({}, use) => {
        await use({ server: needed(PROXY_VARIABLE) });
    },
    scrollbars: async ({ page }, use) => {
        await use(new Scrollbars(page));
    },
    sheets: async ({ hand, page }, use) => {
        await use(new Sheets(page, hand));
    },
    shopping: async ({ catalogue, orderWindow, page, storefront }, use) => {
        await use(new Shopping(page, catalogue, storefront, orderWindow));
    },
    slidingCards: async ({ hand, page }, use) => {
        await use(new SlidingCards(page, hand));
    },
    storefront: async ({ hand, page }, use) => {
        await use(new Storefront(page, hand));
    },
    visitor: async ({ visitors }, use) => {
        await use(visitors.next().value);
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
