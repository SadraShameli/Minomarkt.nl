import {
    cancelOrderWorkflow,
    refundPaymentWorkflow,
} from '@medusajs/medusa/core-flows';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import type { PointsService } from '@minomarkt/medusa/src/modules/points/service';
import { reopenCart } from '@minomarkt/medusa/src/workflows/checkout/reopen-cart';
import { correctStep } from '@minomarkt/medusa/src/workflows/orders/correct-step';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { notPickedUp } from '@minomarkt/medusa/src/workflows/orders/not-picked-up';
import { changeWayOfPaying } from '@minomarkt/medusa/src/workflows/payments/change-way-of-paying';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import {
    makeReady,
    startPreparing,
} from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import { carryOutHandOver } from '@minomarkt/medusa/src/workflows/staff-orders/step-many';
import {
    readFreePieces,
    readStockItems,
} from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import { addMinutes, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ReopenedCart } from '@minomarkt/shared/shapes/cart';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    BookingState,
    CancelCause,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
    PointsState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { PaymentChoice } from '@minomarkt/tests/fakes/mollie/store';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { askedBy, handingOver } from '../integration/money/invented-order.ts';
import { mollieClient, type PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { together, waitFor } from './together.ts';
import {
    readPayments,
    readRefunds,
    readStates,
    waitForAlert,
    waitForMoney,
} from './watch.ts';

const DISH_CENTS = 1950;
const EARNED = 19;
const SPENT = 50;
const SPENT_CENTS = 250;
const STOCK = 20;
const TOGETHER = 10;
const LONG_TEST = 240_000;

let shop: MoneyShop<PretendMollie>;
let dish: TestDish;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let sam: typeof owner;
let checked: string[] = [];

const step = (orderId: string, person = sam) => ({
    ...askedBy(person),
    orderId,
});

async function readyOrder(cart: NewCart = {}): Promise<string> {
    const { orderId } = await shop.order(
        { dishes: [{ dishId: dish.id }], ...cart },
        WayToPay.Cash,
    );
    checked.push(orderId);
    await startPreparing(shop.scope).run({ input: step(orderId) });
    await makeReady(shop.scope).run({ input: step(orderId) });
    return orderId;
}

function pickup(): PickupService {
    return shop.scope.resolve<PickupService>(PICKUP_MODULE);
}

async function bookingOf(orderId: string) {
    const [booking] = await pickup().listPickupBookings({ order_id: orderId });
    if (!booking) {
        throw new Error(`Order ${orderId} has no place.`);
    }
    return booking;
}

async function letTheTimeEnd(orderId: string): Promise<void> {
    await pickup().updatePickupBookings({
        ends_at: addMinutes(new Date(), -1),
        id: (await bookingOf(orderId)).id,
        starts_at: addMinutes(new Date(), -16),
    });
}

async function pointsOf(customerId: string) {
    const { balance, pending } = await shop.scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(customerId);
    return { balance, pending };
}

async function portionsLeft(): Promise<number> {
    const item = (await readStockItems(shop.scope, [dish.variantId])).get(
        dish.variantId,
    );
    if (!item) {
        throw new Error('The dish has no stock.');
    }
    return [...(await readFreePieces(shop.scope, [item])).values()][0] ?? 0;
}

function cancel(orderId: string) {
    return startCancel(shop.scope, {
        ...step(orderId),
        cause: CancelCause.Staff,
        reason: '',
    });
}

function putBack(orderId: string) {
    return correctStep(shop.scope).run({
        input: {
            ...step(orderId, owner),
            reason: 'Verkeerde knop',
            seenState: OrderState.PickedUp,
        },
    });
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    sam = await shop.newStaff(Role.Staff);
    dish = await shop.newDish({ priceCents: DISH_CENTS, stock: STOCK });
});

afterEach(async () => {
    for (const orderId of checked) {
        await shop.checkMoney(orderId);
    }
    checked = [];
});

afterAll(() => shop.stop());

describe('money check 8: paying in the shop', () => {
    it('scenario 34: not picked up, and picked up after all', async () => {
        const customerId = await shop.newCustomer(SPENT);
        const orderId = await readyOrder({ customerId, points: SPENT });
        const toPay = DISH_CENTS - SPENT_CENTS;
        const left = await portionsLeft();
        expect((await shop.checkMoney(orderId)).openCents).toBe(toPay);
        await letTheTimeEnd(orderId);
        await notPickedUp(shop.scope, step(orderId));
        expect((await bookingOf(orderId)).state).toBe(BookingState.Freed);
        expect(await portionsLeft()).toBe(left);
        expect(await pointsOf(customerId)).toEqual({
            balance: SPENT,
            pending: 0,
        });
        expect((await shop.checkMoney(orderId)).openCents).toBe(0);

        await handOver(shop.scope, step(orderId));
        expect(await shop.readState(orderId)).toBe(OrderState.PickedUp);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: toPay,
        });
        expect(await pointsOf(customerId)).toEqual({
            balance: Math.floor(toPay / 100),
            pending: 0,
        });
        expect(await portionsLeft()).toBe(left);
    });

    it('is cancelled after nobody came, with its stock back', async () => {
        const orderId = await readyOrder();
        const left = await portionsLeft();
        await letTheTimeEnd(orderId);
        await notPickedUp(shop.scope, step(orderId));
        await cancel(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        expect(await portionsLeft()).toBe(left + 1);
        expect(await readRefunds(shop, orderId)).toEqual([]);
    });

    it('scenario 35: two people press the same step', async () => {
        const { orderId } = await shop.order(
            { dishes: [{ dishId: dish.id }] },
            WayToPay.Cash,
        );
        checked.push(orderId);
        const { done, refused } = await together([
            () => startPreparing(shop.scope).run({ input: step(orderId) }),
            () => startPreparing(shop.scope).run({ input: step(orderId) }),
        ]);
        expect(done).toHaveLength(1);
        expect(refused).toEqual([
            {
                code: ProblemCode.AlreadyDone,
                values: {
                    at: expect.any(String) as unknown,
                    person: sam.name,
                    state: OrderState.Preparing,
                },
            },
        ]);
        expect(
            (await readStates(shop, orderId)).filter(
                (state) => state === OrderState.Preparing,
            ),
        ).toHaveLength(1);
    });

    it(
        'scenario 36: nine of ten are handed over, one is named',
        async () => {
            const plenty = await shop.newDish({ priceCents: DISH_CENTS });
            const orderIds: string[] = [];
            for (let order = 0; order < TOGETHER; order += 1) {
                const orderId = await readyOrder({
                    dishes: [{ dishId: plenty.id }],
                });
                await pickup().updatePickupBookings({
                    day: dayOf(new Date()),
                    id: (await bookingOf(orderId)).id,
                });
                orderIds.push(orderId);
            }
            const gone = orderIds[4] ?? '';
            await cancel(gone);
            const { asker, content } = handingOver(sam, orderIds);
            const { done, skipped } = await carryOutHandOver(
                shop.scope,
                asker,
                content,
            );
            expect(skipped).toMatchObject([
                {
                    orderId: gone,
                    problem: {
                        code: ProblemCode.NotPossibleNow,
                        values: { state: OrderState.Cancelled },
                    },
                },
            ]);
            expect(done).toHaveLength(TOGETHER - 1);
        },
        LONG_TEST,
    );

    it('scenarios 25 and 37: a wrong step is put right', async () => {
        const customerId = await shop.newCustomer();
        const orderId = await readyOrder({ customerId });
        await handOver(shop.scope, step(orderId));
        expect(await pointsOf(customerId)).toEqual({
            balance: EARNED,
            pending: 0,
        });
        await putBack(orderId);
        expect(await readStates(shop, orderId)).toEqual([
            OrderState.Received,
            OrderState.Preparing,
            OrderState.Ready,
            OrderState.PickedUp,
            OrderState.Ready,
        ]);
        const order = await readOrder(shop.scope, orderId);
        expect(order).toMatchObject({
            openCents: DISH_CENTS,
            state: OrderState.Ready,
        });
        expect(order.notes).toContainEqual(
            expect.objectContaining({
                person: { id: owner.staffId, name: owner.name },
                text: expect.stringContaining('Verkeerde knop') as unknown,
            }),
        );
        expect(order.cash).toHaveLength(1);
        expect(order.cash[0]?.takenBackAt).not.toBeNull();
        expect(await pointsOf(customerId)).toEqual({
            balance: 0,
            pending: EARNED,
        });
        await handOver(shop.scope, step(orderId));
        expect((await shop.checkMoney(orderId)).paidCents).toBe(DISH_CENTS);
        await putBack(orderId);
        await cancel(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        const entries = await shop.scope
            .resolve<PointsService>(POINTS_MODULE)
            .listPointsEntries({
                order_id: orderId,
                state: PointsState.Pending,
            });
        expect(entries).toEqual([]);
    });

    it('scenario 38: an online payment that is left, then paid', async () => {
        const orderId = await readyOrder();
        await shop.startPaying(orderId);
        await shop.sendMessage(
            await shop.answerPayment(orderId, PaymentChoice.Canceled),
        );
        await waitFor(
            'The payment that was left',
            () => readPayments(shop, orderId),
            ([payment]) => payment?.state === PaymentState.Canceled,
        );
        expect(await shop.readState(orderId)).toBe(OrderState.Ready);
        expect((await shop.checkMoney(orderId)).openCents).toBe(DISH_CENTS);

        await shop.startPaying(orderId);
        await shop.pay(orderId);
        await waitForMoney(shop, orderId, ({ openCents }) => openCents === 0);
        expect(await shop.readState(orderId)).toBe(OrderState.Ready);
        await waitForAlert(shop, orderId, AlertKind.PaidOnlineAfterAll);
        expect((await readOrder(shop.scope, orderId)).toCollectCents).toBe(0);
    });

    it('scenario 14: paid online after choosing the shop', async () => {
        const { orderId } = await shop.order({ dishes: [{ dishId: dish.id }] });
        checked.push(orderId);
        const { pay_address: payAddress } = await shop.newestPayment(orderId);
        const mollieId = await shop.answerPayment(orderId, PaymentChoice.Late);
        await changeWayOfPaying(shop.scope, {
            actor: { kind: ActorKind.Guest },
            channel: Channel.Site,
            key: crypto.randomUUID(),
            orderId,
            way: WayToPay.Cash,
        });
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        expect((await shop.checkMoney(orderId)).openCents).toBe(DISH_CENTS);
        const [old] = await readPayments(shop, orderId);
        expect(old?.state).toBe(PaymentState.Replaced);

        await shop.mollie.answer(payAddress ?? '', PaymentChoice.Paid);
        await shop.sendMessage(mollieId);
        await waitForMoney(
            shop,
            orderId,
            ({ paidCents }) => paidCents === DISH_CENTS,
        );
        const order = await readOrder(shop.scope, orderId);
        expect(order.state).toBe(OrderState.Received);
        expect(order.toCollectCents).toBe(0);
        await waitForAlert(shop, orderId, AlertKind.PaidOnlineAfterAll);
        expect(await readRefunds(shop, orderId)).toEqual([]);
    });
});

describe('an old payment link that is paid after all', () => {
    async function leavePaymentOpen() {
        const { orderId } = await shop.order({ dishes: [{ dishId: dish.id }] });
        checked.push(orderId);
        const payment = await shop.newestPayment(orderId);
        expect(payment).toMatchObject({
            method: PayMethod.Ideal,
            state: PaymentState.Open,
        });
        return {
            mollieId: payment.mollie_id,
            orderId,
            payAddress: payment.pay_address ?? '',
        };
    }

    async function payOldLink({
        mollieId,
        orderId,
        payAddress,
    }: Awaited<ReturnType<typeof leavePaymentOpen>>): Promise<void> {
        const [old] = await readPayments(shop, orderId);
        expect(old?.state).toBe(PaymentState.Replaced);
        await shop.mollie.answer(payAddress, PaymentChoice.Paid);
        await shop.sendMessage(mollieId, 2);
        await waitFor(
            'The payment that goes back',
            () => readRefunds(shop, orderId),
            (found) => found.some((refund) => refund.accepted_at !== null),
        );
        await waitForAlert(shop, orderId, AlertKind.PaymentSentBack);
        const refunds = await readRefunds(shop, orderId);
        expect(refunds.map(({ amount_cents }) => amount_cents)).toEqual([
            DISH_CENTS,
        ]);
        const [paid] = await readPayments(shop, orderId);
        expect(paid?.outcome).toBe(PaymentOutcome.PaidBack);
    }

    it('goes back when the order was paid in the shop already', async () => {
        const old = await leavePaymentOpen();
        const { orderId } = old;
        await changeWayOfPaying(shop.scope, {
            actor: { kind: ActorKind.Guest },
            channel: Channel.Site,
            key: crypto.randomUUID(),
            orderId,
            way: WayToPay.Cash,
        });
        await startPreparing(shop.scope).run({ input: step(orderId) });
        await makeReady(shop.scope).run({ input: step(orderId) });
        await handOver(shop.scope, step(orderId));
        await payOldLink(old);
        expect(await shop.readState(orderId)).toBe(OrderState.PickedUp);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: DISH_CENTS,
        });
    });

    it('goes back when the customer changed the order', async () => {
        const old = await leavePaymentOpen();
        const [record] = await shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords({ order_id: old.orderId });
        const reopened = await reopenCart(shop.scope, {
            actor: { kind: ActorKind.Guest },
            asked: {
                customerId: null,
                key: record?.access_key ?? '',
                number: String(record?.visible_number),
            },
            input: {
                cancelsOrder: true,
                cartId: null,
                key: crypto.randomUUID(),
            },
            language: DEFAULT_LOCALE,
        });
        const { cartId } = ReopenedCart.parse(reopened);
        const { orderId: newId } = await shop.place(
            await shop.readOrderInput(cartId, WayToPay.Cash),
        );
        checked.push(newId);
        await payOldLink(old);
        expect(await shop.readState(old.orderId)).toBe(OrderState.Cancelled);
        expect(await shop.readState(newId)).toBe(OrderState.Received);
        expect((await shop.checkMoney(newId)).openCents).toBe(DISH_CENTS);
        expect(await readRefunds(shop, newId)).toEqual([]);
    });
});

describe("Medusa's own workflows, started directly", () => {
    async function refundsAtMollie(mollieId: string): Promise<number> {
        const refunds = await mollieClient(shop.mollie).refunds.list({
            paymentId: mollieId,
        });
        return refunds.result.embedded.refunds.length;
    }

    it('send no money and change no amount of an order', async () => {
        const { orderId } = await shop.paidOrder({
            dishes: [{ dishId: dish.id }],
        });
        checked.push(orderId);
        await waitFor(
            'The received order',
            () => shop.readState(orderId),
            (state) => state === OrderState.Received,
        );
        const payment = await shop.newestPayment(orderId);
        const before = await shop.checkMoney(orderId);
        const refund = await refundPaymentWorkflow(shop.scope).run({
            input: { payment_id: payment.payment_id ?? '' },
            throwOnError: false,
        });
        expect(refund.errors.length).toBeGreaterThan(0);
        await cancelOrderWorkflow(shop.scope).run({
            input: { order_id: orderId },
        });
        expect(await refundsAtMollie(payment.mollie_id)).toBe(0);
        expect(await readRefunds(shop, orderId)).toEqual([]);
        expect(await shop.checkMoney(orderId)).toEqual(before);
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
    });
});
