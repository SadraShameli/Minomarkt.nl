import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../apps/medusa/src/modules/payments/index.ts';
import type { PaymentsService } from '../../../apps/medusa/src/modules/payments/service.ts';
import { PICKUP_MODULE } from '../../../apps/medusa/src/modules/pickup/index.ts';
import type { PickupService } from '../../../apps/medusa/src/modules/pickup/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { encryptText } from '../../../apps/medusa/src/modules/system/settings/cipher.ts';
import { changeWayOfPaying } from '../../../apps/medusa/src/workflows/payments/change-way-of-paying.ts';
import { expireHold } from '../../../apps/medusa/src/workflows/payments/expire-hold.ts';
import { retryPayment } from '../../../apps/medusa/src/workflows/payments/retry-payment.ts';
import { askMollie } from '../../../apps/medusa/src/workflows/payments/settle-payment.ts';
import { startPayment } from '../../../apps/medusa/src/workflows/payments/start-payment.ts';
import { readOrderMoney } from '../../../apps/medusa/src/workflows/place/read-order-money.ts';
import { startMollie } from '../../../infra/local/mollie/server.ts';
import { PaymentChoice } from '../../../infra/local/mollie/store.ts';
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

function retry(orderId: string) {
    return retryPayment(shop.scope, { ...guest(), ...IDEAL, orderId });
}

function payInTheShop(orderId: string) {
    return changeWayOfPaying(shop.scope, {
        ...guest(),
        orderId,
        way: WayToPay.Cash,
    });
}

function payOnline(orderId: string) {
    return changeWayOfPaying(shop.scope, {
        ...guest(),
        ...IDEAL,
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
        file: join(tmpdir(), `mollie-${randomUUID()}.json`),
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

describe('paying again', () => {
    it('makes one new attempt after a failure, however often', async () => {
        const orderId = await newOrder(WayToPay.Online);
        await chooseAtMollie(orderId, PaymentChoice.Failed);
        const first = await retry(orderId);
        const second = await retry(orderId);
        expect(second).toEqual(first);
        expect(first.payAddress).not.toBeNull();
        expect(
            (await attemptsOf(orderId)).map(({ state }) => state),
        ).toEqual([PaymentState.Open, PaymentState.Failed]);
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
        expect((await recordOf(orderId)).state).toBe(
            OrderState.PaymentExpired,
        );
    });
});

describe('another way of paying', () => {
    it.each([
        ['waits', async () => {}],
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
