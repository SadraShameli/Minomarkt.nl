import { tmpdir } from 'node:os';
import path from 'node:path';

import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { encryptText } from '@minomarkt/medusa/src/modules/system/settings/cipher';
import { orderAndPay } from '@minomarkt/medusa/src/workflows/checkout/order-and-pay';
import { changeWayOfPaying } from '@minomarkt/medusa/src/workflows/payments/change-way-of-paying';
import { expireHold } from '@minomarkt/medusa/src/workflows/payments/expire-hold';
import { retryPayment } from '@minomarkt/medusa/src/workflows/payments/retry-payment';
import { askMollie } from '@minomarkt/medusa/src/workflows/payments/settle-payment';
import { startPayment } from '@minomarkt/medusa/src/workflows/payments/start-payment';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    BookingState,
    OrderState,
    PaymentState,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { startMollie } from '@minomarkt/tests/fakes/mollie/server';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { findFreePort } from '../places.ts';
import { type StartedShop, startShop } from '../start.ts';
import { inventDish } from './invented-order.ts';
import {
    fillTime,
    guest,
    inputFor,
    newCart,
    nextTime,
    place,
} from './ordering.ts';

const IDEAL = { cardToken: null, method: PayMethod.Ideal } as const;
const INVENTED_KEY = `test_${'a'.repeat(30)}`;

let shop: StartedShop;
let mollie: ReturnType<typeof startMollie>;
let mollieAddress: string;
let dishId: string;
let orders: OrdersService;
let payments: PaymentsService;
let pickup: PickupService;

async function newOrder(way: WayToPay, chosen = nextTime()): Promise<string> {
    const cartId = await newCart(shop.scope, dishId, chosen);
    const isOnline = way === WayToPay.Online;
    const { orderId } = await place(
        shop.scope,
        await inputFor(shop.scope, cartId, {
            way,
            method: isOnline ? PayMethod.Ideal : null,
        }),
    );
    if (isOnline) {
        await startPayment(shop.scope).run({
            input: { ...guest(), ...IDEAL, orderId },
        });
    }
    return orderId;
}

async function openCentsOf(orderId: string): Promise<number> {
    return (await readOrderMoney(shop.scope, orderId)).openCents;
}

async function retry(orderId: string) {
    return retryPayment(shop.scope, {
        ...guest(),
        ...IDEAL,
        expectedOpenCents: await openCentsOf(orderId),
        orderId,
    });
}

function payInTheShop(orderId: string) {
    return changeWayOfPaying(shop.scope, {
        ...guest(),
        orderId,
        way: WayToPay.Cash,
    });
}

async function payOnline(orderId: string) {
    return changeWayOfPaying(shop.scope, {
        ...guest(),
        ...IDEAL,
        expectedOpenCents: await openCentsOf(orderId),
        orderId,
        way: WayToPay.Online,
    });
}

function attemptsOf(orderId: string) {
    return payments.listMolliePayments(
        { order_id: orderId },
        { order: { attempt: 'DESC' } },
    );
}

async function chooseAtMollie(
    orderId: string,
    choice: PaymentChoice,
): Promise<void> {
    const [attempt] = await attemptsOf(orderId);
    await fetch(`${mollieAddress}/pay/${attempt?.mollie_id}`, {
        method: 'POST',
        body: new URLSearchParams({ choice }),
        redirect: 'manual',
    });
}

async function recordOf(orderId: string) {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    if (record === undefined) {
        throw new Error(`Order ${orderId} has no record.`);
    }
    return record;
}

async function endHold(orderId: string): Promise<void> {
    const ended = addMinutes(new Date(), -1);
    const { id } = await recordOf(orderId);
    await orders.updateOrderRecords({ id, hold_until: ended });
    const bookings = await pickup.listPickupBookings({
        order_id: orderId,
        state: BookingState.Active,
    });
    await pickup.updatePickupBookings(
        bookings.map((booking) => ({ id: booking.id, hold_until: ended })),
    );
}

async function expire(orderId: string): Promise<void> {
    await endHold(orderId);
    await expireHold(shop.scope, { orderId });
}

async function problemOf(work: Promise<unknown>) {
    try {
        await work;
    } catch (error) {
        return readProblem(error)?.code;
    }
    return undefined;
}

beforeAll(async () => {
    const port = await findFreePort();
    mollieAddress = `http://127.0.0.1:${port}`;
    mollie = startMollie({
        port,
        file: path.join(tmpdir(), `mollie-${crypto.randomUUID()}.json`),
    });
    shop = await startShop({
        settings: { MOLLIE_API_ENDPOINT: mollieAddress },
    });
    await shop.scope.resolve<SystemService>(SYSTEM_MODULE).createSettings({
        group: SettingGroup.Keys,
        content: {},
        encrypted_keys: { mollieKey: encryptText(INVENTED_KEY) },
    });
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
    payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    dishId = (await inventDish(shop.scope)).productId;
});

afterAll(async () => {
    await shop.stop();
    await mollie.stop();
});

describe('sending the same cart again', () => {
    async function inputOfCart() {
        const cartId = await newCart(shop.scope, dishId, nextTime());
        const input = await inputFor(shop.scope, cartId, {
            way: WayToPay.Online,
            method: PayMethod.Ideal,
        });
        return { ...input, cardToken: null };
    }

    it('gives the open payment, and never replaces it by another way', async () => {
        const input = await inputOfCart();
        const first = await orderAndPay(shop.scope, input);
        expect(first.payAddress).not.toBeNull();
        expect(await orderAndPay(shop.scope, input)).toEqual(first);
        const withCard = {
            ...input,
            cardToken: 'tkn_invented',
            method: PayMethod.CreditCard,
        };
        expect(await orderAndPay(shop.scope, withCard)).toEqual({
            ...first,
            payAddress: null,
        });
        expect(
            (await attemptsOf(first.orderId)).map(({ method, state }) => [
                method,
                state,
            ]),
        ).toEqual([[PayMethod.Ideal, PaymentState.Open]]);
    });

    it('gives a card its own payment, and another card none', async () => {
        const input = {
            ...(await inputOfCart()),
            cardToken: 'tkn_invented',
            method: PayMethod.CreditCard,
        };
        const first = await orderAndPay(shop.scope, input);
        expect(first.payAddress).not.toBeNull();
        expect(await orderAndPay(shop.scope, input)).toEqual(first);
        const other = { ...input, cardToken: 'tkn_other' };
        expect((await orderAndPay(shop.scope, other)).payAddress).toBeNull();
        expect(await attemptsOf(first.orderId)).toHaveLength(1);
    });

    it('starts nothing after the hold or a failure', async () => {
        const input = await inputOfCart();
        const { orderId } = await orderAndPay(shop.scope, input);
        await endHold(orderId);
        expect((await orderAndPay(shop.scope, input)).payAddress).toBeNull();
        const failed = await inputOfCart();
        const second = await orderAndPay(shop.scope, failed);
        await chooseAtMollie(second.orderId, PaymentChoice.Failed);
        await askMollie(shop.scope, second.orderId);
        expect((await orderAndPay(shop.scope, failed)).payAddress).toBeNull();
        expect(await attemptsOf(second.orderId)).toHaveLength(1);
    });
});

describe('paying again', () => {
    it('does not hold the time again for a card that has failed', async () => {
        const orderId = await newOrder(WayToPay.Online);
        const card = {
            ...guest(),
            cardToken: 'tkn_once',
            expectedOpenCents: await openCentsOf(orderId),
            method: PayMethod.CreditCard,
            orderId,
        };
        expect(await problemOf(retryPayment(shop.scope, card))).toBe(
            ProblemCode.PaymentUnanswered,
        );
        expect(await attemptsOf(orderId)).toHaveLength(1);
        await chooseAtMollie(orderId, PaymentChoice.Failed);
        await retryPayment(shop.scope, card);
        await chooseAtMollie(orderId, PaymentChoice.Failed);
        await askMollie(shop.scope, orderId);
        await expire(orderId);
        expect(await problemOf(retryPayment(shop.scope, card))).toBe(
            ProblemCode.PaymentNotPossible,
        );
        expect((await recordOf(orderId)).state).toBe(OrderState.PaymentExpired);
    });

    it('makes one new attempt after a failure, however often', async () => {
        const orderId = await newOrder(WayToPay.Online);
        await chooseAtMollie(orderId, PaymentChoice.Failed);
        const first = await retry(orderId);
        const second = await retry(orderId);
        expect(second).toEqual(first);
        expect(first.payAddress).not.toBeNull();
        expect((await attemptsOf(orderId)).map(({ state }) => state)).toEqual([
            PaymentState.Open,
            PaymentState.Failed,
        ]);
    });

    it('never asks another amount than the page showed', async () => {
        const orderId = await newOrder(WayToPay.Online);
        const before = await attemptsOf(orderId);
        const shown = (await openCentsOf(orderId)) - 100;
        const press = { ...guest(), ...IDEAL, orderId };
        expect(
            await problemOf(
                retryPayment(shop.scope, {
                    ...press,
                    expectedOpenCents: shown,
                }),
            ),
        ).toBe(ProblemCode.NotPossibleNow);
        expect(await attemptsOf(orderId)).toEqual(before);
    });

    it('asks nothing more when the payment came in meanwhile', async () => {
        const orderId = await newOrder(WayToPay.Online);
        await chooseAtMollie(orderId, PaymentChoice.Paid);
        expect((await retry(orderId)).payAddress).toBeNull();
        expect((await recordOf(orderId)).state).toBe(OrderState.Received);
        expect(await problemOf(retry(orderId))).toBe(
            ProblemCode.NotPossibleNow,
        );
    });

    it('holds everything again when the order had expired', async () => {
        const orderId = await newOrder(WayToPay.Online);
        await expire(orderId);
        await retry(orderId);
        const { hold_until, state } = await recordOf(orderId);
        expect(state).toBe(OrderState.WaitingForPayment);
        expect(hold_until?.getTime()).toBeGreaterThan(Date.now());
    });

    it('is refused when the time is full', async () => {
        const chosen = nextTime();
        const orderId = await newOrder(WayToPay.Online, chosen);
        await expire(orderId);
        await fillTime(shop.scope, chosen);
        expect(await problemOf(retry(orderId))).toBe(ProblemCode.TimeFull);
        expect(await problemOf(payInTheShop(orderId))).toBe(
            ProblemCode.TimeFull,
        );
        expect((await recordOf(orderId)).state).toBe(OrderState.PaymentExpired);
    });
});

describe('another way of paying', () => {
    it.each([
        ['waits', async () => undefined],
        ['has expired', expire],
    ])('receives an order that %s for the shop', async (_, prepare) => {
        const orderId = await newOrder(WayToPay.Online);
        await prepare(orderId);
        await payInTheShop(orderId);
        await payInTheShop(orderId);
        expect(await recordOf(orderId)).toMatchObject({
            state: OrderState.Received,
            way_to_pay: WayToPay.Cash,
            hold_until: null,
        });
        const { openCents, paidCents } = await readOrderMoney(
            shop.scope,
            orderId,
        );
        expect(openCents).toBeGreaterThan(0);
        expect(paidCents).toBe(0);
    });

    it('lets a payment that came in meanwhile win', async () => {
        const orderId = await newOrder(WayToPay.Online);
        await chooseAtMollie(orderId, PaymentChoice.Paid);
        await payInTheShop(orderId);
        expect((await recordOf(orderId)).way_to_pay).toBe(WayToPay.Online);
        expect((await readOrderMoney(shop.scope, orderId)).openCents).toBe(0);
    });

    it('changes nothing until an order for the shop is paid', async () => {
        const orderId = await newOrder(WayToPay.Cash);
        await payOnline(orderId);
        await chooseAtMollie(orderId, PaymentChoice.Expired);
        await askMollie(shop.scope, orderId);
        const stopped = await readOrderMoney(shop.scope, orderId);
        expect(stopped.openCents).toBeGreaterThan(0);
        expect(await recordOf(orderId)).toMatchObject({
            state: OrderState.Received,
            hold_until: null,
        });
        await payOnline(orderId);
        await chooseAtMollie(orderId, PaymentChoice.Paid);
        await askMollie(shop.scope, orderId);
        const paid = await readOrderMoney(shop.scope, orderId);
        expect([paid.openCents, paid.paidCents]).toEqual([
            0,
            stopped.openCents,
        ]);
    });

    it('is not for an order that still waits for its payment', async () => {
        const orderId = await newOrder(WayToPay.Online);
        expect(await problemOf(payOnline(orderId))).toBe(
            ProblemCode.NotPossibleNow,
        );
    });
});
