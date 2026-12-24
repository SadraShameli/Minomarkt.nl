import type { Bought } from '../pages/shopping.ts';

import { expect, test } from '../fixtures.ts';
import { Payment } from '../pages/checkout-page.ts';
import { toldGoogleOnce } from '../pages/purchase.ts';
import { CookieAnswer } from '../pages/storefront.ts';
import { consentOf, Ga4Event, sentByServer } from '../shop/google.ts';
import {
    handOver,
    type Order,
    OrderStatus,
    savedOrder,
} from '../shop/orders.ts';

const ALLOWED = 'granted';
const REFUSED = 'denied';

test.use({ hasAnsweredCookies: false });

async function isMeasuredOnce(order: Order, bought: Bought): Promise<void> {
    await toldGoogleOnce(Ga4Event.OrderPlaced, order, bought);
    await handOver(order.id, OrderStatus.PickedUp);
    await handOver(order.id, OrderStatus.Completed);
    await toldGoogleOnce(Ga4Event.Purchase, order, bought);
    await toldGoogleOnce(Ga4Event.OrderPlaced, order, bought);
}

test.describe('an order is measured', { tag: '@phone' }, () => {
    test('without a choice, but not for advertising', async ({
        checkout,
        google,
        page,
        shopping,
        storefront,
    }) => {
        const bought = await shopping.choiceDish(2);
        await storefront.cartHolds(2);
        expect(await consentOf(page)).toEqual({
            ad_storage: REFUSED,
            analytics_storage: ALLOWED,
        });
        expect(google.isLoaded).toBe(true);

        await checkout.open();
        expect(google.sent(Ga4Event.AddToCart)).toBe(1);
        await checkout.fill(Payment.Cash);

        await isMeasuredOnce(await savedOrder(await checkout.place()), bought);
    });

    test('after Accepteren, for advertising too', async ({
        catalogue,
        checkout,
        google,
        page,
        shopping,
        storefront,
    }) => {
        await storefront.open(catalogue.pages.home);
        await storefront.answerCookies(CookieAnswer.Accept);
        expect(await consentOf(page)).toEqual({
            ad_storage: ALLOWED,
            analytics_storage: ALLOWED,
        });
        const bought = await shopping.choiceDish();
        await storefront.cartHolds(1);

        await checkout.open();
        expect(google.sent(Ga4Event.AddToCart)).toBe(1);
        await checkout.fill(Payment.Cash);

        await isMeasuredOnce(await savedOrder(await checkout.place()), bought);
    });
});

test(
    'after Weiger nothing is measured, not even the order',
    { tag: '@phone' },
    async ({ catalogue, checkout, google, page, shopping, storefront }) => {
        await storefront.open(catalogue.pages.home);
        await expect.poll(() => google.sent(Ga4Event.PageView)).toBe(1);
        await storefront.answerCookies(CookieAnswer.Refuse);
        expect(await consentOf(page)).toEqual({
            ad_storage: REFUSED,
            analytics_storage: REFUSED,
        });
        expect(await google.knowsVisitor()).toBe(false);
        const before = google.hits;

        await shopping.choiceDish();
        await storefront.cartHolds(1);
        await checkout.open();
        await checkout.fill(Payment.Cash);
        const order = await savedOrder(await checkout.place());
        await handOver(order.id, OrderStatus.PickedUp);

        expect(google.hits).toBe(before);
        expect(await sentByServer(order.number)).toEqual([]);
    },
);
