import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
    createStep,
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { withOrderLock } from '@minomarkt/medusa/src/lib/locks';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { notPickedUp } from '@minomarkt/medusa/src/workflows/orders/not-picked-up';
import { checkedOrderId } from '@minomarkt/medusa/src/workflows/orders/staff-step';
import { recordCash } from '@minomarkt/medusa/src/workflows/payments/cash-payment';
import { startPayment } from '@minomarkt/medusa/src/workflows/payments/start-payment';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { carryOutHandOver } from '@minomarkt/medusa/src/workflows/staff-orders/step-many';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    BookingState,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
} from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { startMollie } from '@minomarkt/tests/fakes/mollie/server';
import { subMinutes } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    askedBy,
    handingOver,
    inventStaff,
    problemOf,
} from './invented-order.ts';
import {
    cook,
    guest,
    type Person,
    placeCashOrder,
    type PlacedOrder,
    prepareSale,
} from './placed-order.ts';

const fault = createStep('fault-after-cash', async () => {
    throw new Error('Invented fault');
});

const recordAndFail = createWorkflow(
    'record-cash-and-fail',
    (input: WorkflowData<{ actor: Person; orderId: string }>) => {
        withOrderLock(checkedOrderId(input), () => {
            recordCash.runAsStep({ input });
            fault();
        });
        return new WorkflowResponse(input);
    },
);

let folder: string;
let mollie: ReturnType<typeof startMollie>;
let shop: StartedShop;
let pickup: PickupService;
let payments: PaymentsService;
let dishId: string;
let sam: Person;

async function readyOrder(): Promise<PlacedOrder> {
    const order = await placeCashOrder(shop.scope, dishId);
    await cook(shop.scope, sam, order.orderId, OrderState.Ready);
    return order;
}

function hand(orderId: string) {
    return handOver(shop.scope, { ...askedBy(sam), orderId });
}

async function bookingOf(orderId: string) {
    const [booking] = await pickup.listPickupBookings({ order_id: orderId });
    if (!booking) {
        throw new Error(`Order ${orderId} has no place.`);
    }
    return booking;
}

async function recordOf(orderId: string) {
    const [record] = await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId });
    return record;
}

async function startOnline(orderId: string) {
    await startPayment(shop.scope).run({
        input: {
            ...guest(),
            cardToken: null,
            method: PayMethod.Ideal,
            orderId,
        },
    });
    const [attempt] = await payments.listMolliePayments({ order_id: orderId });
    return attempt;
}

beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'hand-over-'));
    mollie = startMollie({ file: path.join(folder, 'state.json'), port: 0 });
    shop = await startShop({
        settings: { MOLLIE_API_ENDPOINT: mollie.address },
    });
    pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
    payments = shop.scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    dishId = await prepareSale(shop.scope);
    sam = await inventStaff(shop.scope, Role.Staff);
});

afterAll(async () => {
    await shop.stop();
    await mollie.stop();
    await rm(folder, { force: true, recursive: true });
});

describe('handing over', () => {
    it('records exactly what is open, once', async () => {
        const { orderId, totalCents } = await readyOrder();
        const problems = await Promise.all([
            problemOf(hand(orderId)),
            problemOf(hand(orderId)),
        ]);
        expect(problems).toContain(null);
        expect(problems).toContainEqual(
            expect.objectContaining({ code: ProblemCode.AlreadyDone }),
        );
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 0,
            paidCents: totalCents,
        });
        expect((await bookingOf(orderId)).state).toBe(BookingState.Freed);
    });

    it('records no cash when it was paid online meanwhile', async () => {
        const { orderId, totalCents } = await readyOrder();
        const attempt = await startOnline(orderId);
        await fetch(`${mollie.address}/pay/${attempt?.mollie_id}`, {
            body: new URLSearchParams({ choice: 'paid' }),
            method: 'POST',
            redirect: 'manual',
        });
        await hand(orderId);
        expect((await recordOf(orderId))?.state).toBe(OrderState.PickedUp);
        expect(await payments.listCashPayments({ order_id: orderId })).toEqual(
            [],
        );
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 0,
            paidCents: totalCents,
        });
    });

    it('closes an online payment that was not finished', async () => {
        const { orderId } = await readyOrder();
        await startOnline(orderId);
        await hand(orderId);
        const [attempt] = await payments.listMolliePayments({
            order_id: orderId,
        });
        expect(attempt?.outcome).toBe(PaymentOutcome.None);
        expect([PaymentState.Canceled, PaymentState.Replaced]).toContain(
            attempt?.state,
        );
        expect(
            await payments.listCashPayments({ order_id: orderId }),
        ).toHaveLength(1);
    });

    it('works after a run that stopped once the cash was taken', async () => {
        const { orderId, totalCents } = await readyOrder();
        await expect(
            recordAndFail(shop.scope).run({ input: { actor: sam, orderId } }),
        ).rejects.toThrow('Invented fault');
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: totalCents,
        });
        await hand(orderId);
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 0,
        });
    });

    it('takes together only ready orders of today', async () => {
        const [today, tomorrow] = [await readyOrder(), await readyOrder()];
        const { id } = await bookingOf(today.orderId);
        await pickup.updatePickupBookings({ day: dayOf(new Date()), id });
        const { asker, content } = handingOver(sam, [
            today.orderId,
            tomorrow.orderId,
        ]);
        expect(
            await carryOutHandOver(shop.scope, asker, content),
        ).toMatchObject({
            done: [today.orderId],
            skipped: [
                {
                    orderId: tomorrow.orderId,
                    problem: { code: ProblemCode.NotPossibleNow },
                },
            ],
        });
        expect((await recordOf(today.orderId))?.handed_over_together).toBe(
            true,
        );
    });
});

describe('not picked up', () => {
    it('waits for the end of the time, and can be picked up later', async () => {
        const { orderId, totalCents } = await readyOrder();
        const leave = () =>
            notPickedUp(shop.scope, { ...askedBy(sam), orderId });
        expect((await problemOf(leave()))?.code).toBe(
            ProblemCode.NotPossibleNow,
        );
        const { id } = await bookingOf(orderId);
        await pickup.updatePickupBookings({
            ends_at: subMinutes(new Date(), 1),
            id,
            starts_at: subMinutes(new Date(), 16),
        });
        await leave();
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 0,
            paidCents: 0,
        });
        await hand(orderId);
        expect(await readOrderMoney(shop.scope, orderId)).toMatchObject({
            openCents: 0,
            paidCents: totalCents,
        });
    });
});
