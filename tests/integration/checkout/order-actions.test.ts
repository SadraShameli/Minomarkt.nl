import { tmpdir } from 'node:os';
import path from 'node:path';

import { Modules } from '@medusajs/framework/utils';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { encryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { reopenCart } from '@minomarkt/medusa/src/workflows/checkout/reopen-cart';
import { expireHold } from '@minomarkt/medusa/src/workflows/payments/expire-hold';
import { startPayment } from '@minomarkt/medusa/src/workflows/payments/start-payment';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ReopenedCart } from '@minomarkt/shared/shapes/cart';
import { ReviewQuestion } from '@minomarkt/shared/shapes/checkout';
import { OrderView, PlacedOrder } from '@minomarkt/shared/shapes/order';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { DEFAULT_LOCALE, Locale } from '@minomarkt/shared/values/locale';
import {
    BookingState,
    OrderState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { startMollie } from '@minomarkt/tests/fakes/mollie/server';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { newAddress } from '../account/accounts.ts';
import { makeDish, Visitor } from '../cart/cart-shop.ts';
import { inventDish } from '../money/invented-order.ts';
import { guest, inputFor, newCart, place } from '../money/ordering.ts';
import { findFreePort } from '../places.ts';
import { type StartedShop, startShop } from '../start.ts';

const INVENTED_KEY = `test_${'a'.repeat(30)}`;
const IDEAL = { cardToken: null, method: PayMethod.Ideal } as const;

interface Ordered {
    readonly key: string;
    readonly number: number;
    readonly orderId: string;
}

let shop: StartedShop;
let mollie: ReturnType<typeof startMollie>;
let mollieAddress: string;
let dishId: string;
let orders: OrdersService;
let visitors = 0;

async function recordOf(orderId: string) {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    if (record === undefined) {
        throw new Error(`Order ${orderId} has no record.`);
    }
    return record;
}

async function newOrder(way: WayToPay): Promise<Ordered> {
    const isOnline = way === WayToPay.Online;
    const { orderId } = await place(
        shop.scope,
        await inputFor(shop.scope, await newCart(shop.scope, dishId), {
            method: isOnline ? PayMethod.Ideal : null,
            way,
        }),
    );
    if (isOnline) {
        await startPayment(shop.scope).run({
            input: { ...guest(), ...IDEAL, orderId },
        });
    }
    const { access_key, visible_number } = await recordOf(orderId);
    return { key: access_key, number: visible_number, orderId };
}

async function press(
    { key, number }: Pick<Ordered, 'key' | 'number'>,
    action: string,
    body: object = {},
    language: Locale = DEFAULT_LOCALE,
): Promise<unknown> {
    visitors += 1;
    const response = await shop.ask(
        `/store/shop/orders/${number}/${action}?key=${key}`,
        {
            body: JSON.stringify({ key: crypto.randomUUID(), ...body }),
            headers: {
                'content-type': 'application/json',
                'x-visitor-ip': `203.0.113.${visitors}`,
                'x-medusa-locale': language,
            },
            method: 'POST',
        },
    );
    return response.json();
}

function codeOf(answer: unknown): string | undefined {
    return ShopProblem.safeParse(answer).data?.code;
}

async function chooseAtMollie(
    { orderId }: Ordered,
    choice: PaymentChoice,
): Promise<void> {
    const [attempt] = await shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments(
            { order_id: orderId },
            { order: { attempt: 'DESC' }, take: 1 },
        );
    await fetch(`${mollieAddress}/pay/${attempt?.mollie_id}`, {
        body: new URLSearchParams({ choice }),
        method: 'POST',
        redirect: 'manual',
    });
}

async function expire({ orderId }: Ordered, isOver = false): Promise<void> {
    const pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    const hold_until = addMinutes(new Date(), -1);
    const { id } = await recordOf(orderId);
    await orders.updateOrderRecords({ id, hold_until });
    const bookings = await pickup.listPickupBookings({
        order_id: orderId,
        state: BookingState.Active,
    });
    await pickup.updatePickupBookings(
        bookings.map((booking) => ({
            id: booking.id,
            hold_until,
            ...(isOver && {
                ends_at: addMinutes(new Date(), -15),
                starts_at: addMinutes(new Date(), -30),
            }),
        })),
    );
    await expireHold(shop.scope, { orderId });
}

beforeAll(async () => {
    const port = await findFreePort();
    mollieAddress = `http://127.0.0.1:${port}`;
    mollie = startMollie({
        file: path.join(tmpdir(), `mollie-${crypto.randomUUID()}.json`),
        port,
    });
    shop = await startShop({
        settings: { MOLLIE_API_ENDPOINT: mollieAddress },
    });
    await shop.worker.stop();
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).createSettings({
        content: {},
        encrypted_keys: { mollieKey: encryptText(INVENTED_KEY) },
        group: SettingGroup.Keys,
    });
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    dishId = (await inventDish(shop.scope)).productId;
});

afterAll(async () => {
    await shop.stop();
    await mollie.stop();
});

async function payOnline(order: Ordered) {
    const { openCents } = await readOrderMoney(shop.scope, order.orderId);
    return press(order, 'pay', { ...IDEAL, expectedOpenCents: openCents });
}

function payInTheShop(order: Ordered) {
    return press(order, 'way', { way: WayToPay.Cash });
}

describe('the buttons of an order that is not paid', () => {
    it('keeps the contact language during automatic settlement', async () => {
        const order = await newOrder(WayToPay.Online);
        const before = await recordOf(order.orderId);
        const view = await press(order, 'returned', {}, Locale.Persian);
        expect(OrderView.parse(view).number).toBe(String(order.number));
        const after = await recordOf(order.orderId);
        expect(after.contact_language).toBe(before.contact_language);
    });

    it('keeps the contact language after invalid input', async () => {
        const order = await newOrder(WayToPay.Cash);
        const before = await recordOf(order.orderId);
        for (const action of ['pay', 'way', 'cancel', 'returned']) {
            const invalid = { key: '', redirectFailed: 'invalid' };
            const response = await press(
                order,
                action,
                invalid,
                Locale.Persian,
            );
            expect(codeOf(response)).toBe(ProblemCode.DetailsMissing);
            const after = await recordOf(order.orderId);
            expect(after.contact_language).toBe(before.contact_language);
        }
    });

    it('keeps one payment across languages for one press', async () => {
        const order = await newOrder(WayToPay.Cash);
        const { openCents } = await readOrderMoney(shop.scope, order.orderId);
        const body = {
            ...IDEAL,
            expectedOpenCents: openCents,
            key: crypto.randomUUID(),
        };
        const first = PlacedOrder.parse(await press(order, 'pay', body));
        const again = PlacedOrder.parse(
            await press(order, 'pay', body, Locale.Persian),
        );
        expect(first.payAddress).not.toBeNull();
        expect(again.payAddress).toBeNull();
        expect(again.address).toBe(first.address);
        const attempts = await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listMolliePayments({ order_id: order.orderId });
        expect(attempts).toHaveLength(1);
    });

    it('pays again after a failed payment', async () => {
        const order = await newOrder(WayToPay.Online);
        await chooseAtMollie(order, PaymentChoice.Failed);
        const view = OrderView.parse(await press(order, 'returned'));
        expect(view.lastAttempt?.state).toBe('failed');
        expect(view.possible.pay.possible).toBe(true);
        const paid = PlacedOrder.parse(await payOnline(order));
        expect(paid.payAddress).not.toBeNull();
    });

    it('pays in the shop instead, also when it had expired', async () => {
        const order = await newOrder(WayToPay.Online);
        await expire(order);
        await payInTheShop(order);
        expect(await recordOf(order.orderId)).toMatchObject({
            state: OrderState.Received,
            way_to_pay: WayToPay.Cash,
        });
    });

    it.each([
        ['pay', payOnline],
        ['way', payInTheShop],
    ])(
        'gives the reason of the page at %s when the time is over',
        async (_, choose) => {
            const order = await newOrder(WayToPay.Online);
            await expire(order, true);
            const view = OrderView.parse(await press(order, 'returned'));
            expect(view.possible.pay).toMatchObject({
                possible: false,
                reason: { code: ProblemCode.TimeInvalid },
            });
            expect(codeOf(await choose(order))).toBe(ProblemCode.TimeInvalid);
        },
    );

    it('cancels, also at a second press', async () => {
        const order = await newOrder(WayToPay.Online);
        for (const _ of [1, 2]) {
            expect(OrderView.parse(await press(order, 'cancel')).state).toBe(
                OrderState.Cancelled,
            );
        }
    });

    it('goes back into the open cart of the account, which keeps its dishes', async () => {
        const { scope } = shop;
        const { key, number } = await newOrder(WayToPay.Online);
        const { id: customerId } = await scope
            .resolve(Modules.CUSTOMER)
            .createCustomers({ email: newAddress(), has_account: true });
        const customer = await Visitor.withCart(shop, customerId);
        const toast = await makeDish(scope, 'Toast', 7.95);
        await customer.order(toast.productId);

        const { cart, cartId } = ReopenedCart.parse(
            await reopenCart(scope, {
                actor: { customerId, kind: ActorKind.Customer },
                asked: { customerId, key, number: String(number) },
                input: {
                    cancelsOrder: true,
                    cartId: null,
                    key: crypto.randomUUID(),
                },
                language: DEFAULT_LOCALE,
            }),
        );

        expect(cartId).toBe(customer.cartId);
        expect(cart.lines.map((line) => [line.dishId, line.pieces])).toEqual([
            [toast.productId, 1],
            [dishId, 2],
        ]);
        const carts = await scope
            .resolve(Modules.CART)
            .listCarts({ customer_id: customerId });
        expect(carts).toHaveLength(1);
    });

    it('goes back once, for two tabs while a third adds a dish', async () => {
        const { scope } = shop;
        const { key, number } = await newOrder(WayToPay.Online);
        const visitor = await Visitor.withCart(shop);
        await visitor.order(dishId);
        const toast = await makeDish(scope, 'Toast', 7.95);
        const reopen = () =>
            reopenCart(scope, {
                actor: { kind: ActorKind.Guest },
                asked: { customerId: null, key, number: String(number) },
                input: {
                    cancelsOrder: true,
                    cartId: visitor.cartId,
                    key: crypto.randomUUID(),
                },
                language: DEFAULT_LOCALE,
            });
        const answers = await Promise.all([
            reopen(),
            reopen(),
            visitor.order(toast.productId),
        ]);
        expect(ReopenedCart.parse(answers[0]).cartId).toBe(visitor.cartId);
        const pieces = Object.fromEntries(
            (await visitor.read()).lines.map((line) => [
                line.dishId,
                line.pieces,
            ]),
        );
        expect(pieces).toEqual({ [dishId]: 3, [toast.productId]: 1 });
    });

    it('goes back into one new cart for two tabs without a cart', async () => {
        const { key, number } = await newOrder(WayToPay.Online);
        const reopen = async () =>
            ReopenedCart.parse(
                await reopenCart(shop.scope, {
                    actor: { kind: ActorKind.Guest },
                    asked: { customerId: null, key, number: String(number) },
                    input: {
                        cancelsOrder: true,
                        cartId: null,
                        key: crypto.randomUUID(),
                    },
                    language: DEFAULT_LOCALE,
                }),
            );
        const [one, other] = await Promise.all([reopen(), reopen()]);
        expect(other.cartId).toBe(one.cartId);
        expect(other.cart.lines.map(({ pieces }) => pieces)).toEqual([2]);
    });
});

describe('the buttons of an order that is received', () => {
    it('pays online without a change of state or hold', async () => {
        const order = await newOrder(WayToPay.Cash);
        const paid = PlacedOrder.parse(await payOnline(order));
        expect(paid.payAddress).not.toBeNull();
        expect(await recordOf(order.orderId)).toMatchObject({
            hold_until: null,
            state: OrderState.Received,
            way_to_pay: WayToPay.Cash,
        });
    });

    it('cannot be cancelled by the customer any more', async () => {
        const order = await newOrder(WayToPay.Cash);
        expect(codeOf(await press(order, 'cancel'))).toBe(
            ProblemCode.NotPossibleNow,
        );
        expect((await recordOf(order.orderId)).state).toBe(OrderState.Received);
    });

    it('cannot be paid again once it is paid', async () => {
        const order = await newOrder(WayToPay.Online);
        await chooseAtMollie(order, PaymentChoice.Paid);
        expect(OrderView.parse(await press(order, 'returned')).state).toBe(
            OrderState.Received,
        );
        expect(codeOf(await payOnline(order))).toBe(ProblemCode.NotPossibleNow);
    });
});

describe('the question of Google for a review', () => {
    it('is asked once, also for two pages at once', async () => {
        const order = await newOrder(WayToPay.Cash);
        const answers = await Promise.all([
            press(order, 'review-question'),
            press(order, 'review-question'),
        ]);
        expect(
            answers.filter((answer) => ReviewQuestion.parse(answer).ask),
        ).toHaveLength(1);
        expect(await press(order, 'review-question')).toEqual({ ask: false });
        expect(
            (await recordOf(order.orderId)).google_review_asked_at,
        ).not.toBeNull();
    });

    it('waits until the order is received', async () => {
        const order = await newOrder(WayToPay.Online);
        expect(await press(order, 'review-question')).toEqual({ ask: false });
        await chooseAtMollie(order, PaymentChoice.Paid);
        await press(order, 'returned');
        expect(await press(order, 'review-question')).toEqual({ ask: true });
    });
});

it.each(['pay', 'way', 'cancel', 'returned', 'review-question'])(
    'gives %s to nobody without the key',
    async (action) => {
        const { number } = await newOrder(WayToPay.Cash);
        const answers = await Promise.all([
            press({ key: 'wrong', number }, action, IDEAL),
            press({ key: 'wrong', number: 1 }, action, IDEAL),
        ]);
        expect(answers.map(codeOf)).toEqual([
            ProblemCode.NotFound,
            ProblemCode.NotFound,
        ]);
    },
);
