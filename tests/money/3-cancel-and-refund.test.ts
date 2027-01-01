import {
    ContainerRegistrationKeys,
    Modules,
    OrderChangeType,
} from '@medusajs/framework/utils';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { withOrderLock } from '@minomarkt/medusa/src/lib/locks';
import { LEDGER_MODULE } from '@minomarkt/medusa/src/modules/ledger/index';
import type { LedgerService } from '@minomarkt/medusa/src/modules/ledger/service';
import { StepKind } from '@minomarkt/medusa/src/modules/orders/history';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { notPickedUp } from '@minomarkt/medusa/src/workflows/orders/not-picked-up';
import { retryPayment } from '@minomarkt/medusa/src/workflows/payments/retry-payment';
import {
    planOpenChargebacks,
    splitOutsideRefund,
} from '@minomarkt/medusa/src/workflows/payments/sync-outside';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { changeState } from '@minomarkt/medusa/src/workflows/place/change-state';
import { readOrderMoney } from '@minomarkt/medusa/src/workflows/place/read-order-money';
import { readLines } from '@minomarkt/medusa/src/workflows/place/save-line-amounts';
import {
    readRows,
    standingRows,
} from '@minomarkt/medusa/src/workflows/place/write-amount-rows';
import {
    continueCancel,
    refundAndFinish,
    startCancel,
} from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { previewRefund } from '@minomarkt/medusa/src/workflows/refunds/preview-refund';
import { refundByHand } from '@minomarkt/medusa/src/workflows/refunds/refund-by-hand';
import { refundOrder } from '@minomarkt/medusa/src/workflows/refunds/refund-order';
import {
    RefundAnswer as SentAnswer,
    sendRefund,
} from '@minomarkt/medusa/src/workflows/refunds/send-refund';
import {
    addUpFigures,
    readCountedOrders,
    readFigures,
} from '@minomarkt/medusa/src/workflows/reports/read/staff-figures';
import { ReportDate } from '@minomarkt/medusa/src/workflows/reports/read/standard/choices';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import {
    makeReady,
    startPreparing,
} from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import { sumPerRate } from '@minomarkt/money';
import { addMinutes, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { type RefundTarget, RefundWhat } from '@minomarkt/shared/shapes/refund';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountRowKind,
    AttentionKind,
    BookingState,
    CancelCause,
    OrderState,
    PaymentOutcome,
    PaymentState,
    PayMethod,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
    VatClass,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import {
    PaymentChoice,
    RefundAnswer,
} from '@minomarkt/tests/fakes/mollie/store';
import { subDays } from 'date-fns';
import {
    afterAll,
    afterEach,
    beforeAll,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import { z } from 'zod';

import { askedBy, problemOf } from '../integration/money/invented-order.ts';
import { changeDishes } from './change.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { together, waitFor } from './together.ts';
import {
    changedMeanwhile,
    letTimePass,
    readAlerts,
    readMessages,
    readPayments,
    readRefunds,
    readStates,
    waitForAlert,
    waitForMessage,
    waitForMoney,
} from './watch.ts';

const OrdersWithFulfillments = z.array(
    z.object({ fulfillments: z.array(z.object({ id: z.string() })) }),
);

const DISH_CENTS = 1950;
const SOUP_CENTS = 550;
const BEER_CENTS = 370;
const TOTAL_CENTS = DISH_CENTS + SOUP_CENTS;
const PART_CENTS = 300;
const SOME_DAYS = 3 * 24 * 60;
const LONG_TEST = 120_000;

const onlyRequestCancel = createWorkflow(
    'only-request-cancel',
    (
        input: WorkflowData<{
            orderId: string;
            person?: Actor;
            reason?: string;
        }>,
    ) => {
        withOrderLock(input.orderId, () =>
            changeState(
                transform(
                    { input },
                    ({ input: { orderId, person, reason } }) => ({
                        actor: person ?? ({ kind: ActorKind.System } as const),
                        cause: CancelCause.Customer,
                        channel:
                            person === undefined
                                ? Channel.System
                                : Channel.Dashboard,
                        holdUntil: null,
                        kind: StepKind.Forward,
                        note: reason,
                        orderId,
                        reason: null,
                        seenState: null,
                        to: OrderState.CancelRequested,
                    }),
                ),
            ),
        );
        return new WorkflowResponse(input.orderId);
    },
);

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let dish: TestDish;
let soup: TestDish;
let beer: TestDish;
let checked: string[] = [];

function dishes(): NewCart {
    return { dishes: [{ dishId: dish.id }, { dishId: soup.id }] };
}

async function waitForState(orderId: string, state: OrderState) {
    await waitFor(
        `The state "${state}"`,
        () => shop.readState(orderId),
        (now) => now === state,
    );
}

async function paidOrder(cart: NewCart = dishes()): Promise<string> {
    const { orderId } = await shop.paidOrder(cart);
    checked.push(orderId);
    await waitForState(orderId, OrderState.Received);
    return orderId;
}

function listChargebacks(paymentId: string) {
    return shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listChargebacks({ mollie_payment_id: paymentId });
}

function cancel(orderId: string) {
    return startCancel(shop.scope, {
        ...askedBy(owner),
        cause: CancelCause.Staff,
        orderId,
        reason: 'Verzonnen',
    });
}

async function refundPart(orderId: string, amountCents = PART_CENTS) {
    const target = { amountCents, what: RefundWhat.Amount } as const;
    const { key: previewKey } = await previewRefund(shop.scope, {
        orderId,
        target,
    });
    return refundOrder(shop.scope, {
        ...askedBy(owner),
        orderId,
        previewKey,
        reason: 'Verzonnen',
        stock: [],
        target,
    });
}

async function refundPiece(orderId: string, dishCents: number) {
    const lines = await readLines(shop.scope, orderId);
    const line = lines.find(({ netCents }) => netCents === dishCents);
    const target = {
        lines: [{ lineId: line?.lineId ?? '', pieces: 1 }],
        what: RefundWhat.Lines,
    } as const satisfies RefundTarget;
    const { key: previewKey } = await previewRefund(shop.scope, {
        orderId,
        target,
    });
    return refundOrder(shop.scope, {
        ...askedBy(owner),
        orderId,
        previewKey,
        reason: 'Verzonnen',
        stock: [],
        target,
    });
}

async function leftPerRate(orderId: string): Promise<number[][]> {
    return sumPerRate(await shop.readLedger(orderId))
        .filter(({ netCents, vatCents }) => netCents !== 0 || vatCents !== 0)
        .map(({ netCents, vatCents, vatRate }) => [
            vatRate,
            netCents,
            vatCents,
        ]);
}

async function expectNothingLeft(orderId: string): Promise<void> {
    const rows = await shop.readLedger(orderId);
    expect(rows.reduce((sum, { netCents }) => sum + netCents, 0)).toBe(0);
    expect(rows.reduce((sum, { vatCents }) => sum + vatCents, 0)).toBe(0);
    expect(await shop.checkMoney(orderId)).toMatchObject({
        leftToRefundCents: 0,
        onTheWayCents: 0,
        openCents: 0,
    });
}

async function mollieIdOf(orderId: string): Promise<string> {
    return (await shop.newestPayment(orderId)).mollie_id;
}

async function countOf(orderId: string, kind: AmountRowKind) {
    const rows = standingRows(await readRows(shop.scope, orderId));
    return rows
        .filter((row) => row.kind === kind)
        .reduce((sum, row) => sum + row.net_cents, 0);
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: DISH_CENTS });
    soup = await shop.newDish({ priceCents: SOUP_CENTS });
    beer = await shop.newDish({ priceCents: BEER_CENTS, vat: VatClass.High });
});

afterEach(async () => {
    for (const orderId of checked) {
        await shop.checkMoney(orderId);
    }
    checked = [];
});

afterAll(() => shop.stop());

describe('money check 3: cancelling', () => {
    it('scenario 29: a cancel frees everything and pays back once', async () => {
        const orderId = await paidOrder();
        await cancel(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        expect((await readStates(shop, orderId)).slice(-2)).toEqual([
            OrderState.CancelRequested,
            OrderState.Cancelled,
        ]);
        const refunds = await readRefunds(shop, orderId);
        expect(refunds.map((refund) => refund.amount_cents)).toEqual([
            TOTAL_CENTS,
        ]);
        const [booking] = await shop.scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings({ order_id: orderId });
        expect(booking?.state).toBe(BookingState.Freed);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderCancelled),
        ).toHaveLength(1);
        expect((await problemOf(cancel(orderId)))?.code).toBe(
            ProblemCode.AlreadyDone,
        );
        await expectNothingLeft(orderId);
    });

    it('scenario 30: a refused refund can be tried again', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.answerRefunds(mollieId, RefundAnswer.Refuse);
        const [sent] = await cancel(orderId);
        expect(sent?.answer).toBe(SentAnswer.Refused);
        expect(await shop.readState(orderId)).toBe(OrderState.CancelRequested);
        expect(
            await readAlerts(shop, orderId, AlertKind.RefundFailed),
        ).toHaveLength(1);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            leftToRefundCents: TOTAL_CENTS,
        });
        await shop.mollie.answerRefunds(mollieId, RefundAnswer.Accept);
        await continueCancel(shop.scope, orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        await expectNothingLeft(orderId);
    });

    it('scenario 30: a refused refund can be given by hand', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.answerRefunds(mollieId, RefundAnswer.Refuse);
        await cancel(orderId);
        await refundByHand(shop.scope, {
            ...askedBy(owner),
            amountCents: TOTAL_CENTS,
            day: dayOf(new Date()),
            orderId,
            reason: 'Aan de balie',
            triesAgain: null,
        });
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        await expectNothingLeft(orderId);
    });

    it('scenario 33: a cancel after a refund gives the rest', async () => {
        const orderId = await paidOrder();
        await refundPart(orderId);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: PART_CENTS,
            leftToRefundCents: TOTAL_CENTS - PART_CENTS,
        });
        await cancel(orderId);
        const refunds = await readRefunds(shop, orderId);
        expect(refunds.map((refund) => refund.amount_cents)).toEqual([
            PART_CENTS,
            TOTAL_CENTS - PART_CENTS,
        ]);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        await expectNothingLeft(orderId);
    });

    it('scenario 44: a payment during the cancel goes back', async () => {
        const { orderId } = await shop.order(dishes());
        checked.push(orderId);
        await onlyRequestCancel(shop.scope).run({ input: { orderId } });
        await shop.pay(orderId);
        await waitFor(
            'The booked payment',
            () => readPayments(shop, orderId),
            ([payment]) => payment?.outcome === PaymentOutcome.Booked,
        );
        expect(await shop.readState(orderId)).toBe(OrderState.CancelRequested);
        expect((await shop.checkMoney(orderId)).paidCents).toBe(TOTAL_CENTS);
        await letTimePass(shop, orderId, 2);
        await syncPayments(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderConfirmed),
        ).toEqual([]);
        await expectNothingLeft(orderId);
    });

    it('goes on with a cancel that stopped after its state', async () => {
        const orderId = await paidOrder();
        await onlyRequestCancel(shop.scope).run({ input: { orderId } });
        const readPlace = async () => {
            const [booking] = await shop.scope
                .resolve<PickupService>(PICKUP_MODULE)
                .listPickupBookings({ order_id: orderId });
            return booking?.state;
        };
        expect(await readPlace()).toBe(BookingState.Active);
        expect((await problemOf(cancel(orderId)))?.code).toBe(
            ProblemCode.AlreadyDone,
        );
        for (const step of [startPreparing, makeReady]) {
            expect(
                (
                    await problemOf(
                        step(shop.scope).run({
                            input: { ...askedBy(owner), orderId },
                        }),
                    )
                )?.code,
            ).toBe(ProblemCode.NotPossibleNow);
        }
        for (let turn = 0; turn < 2; turn += 1) {
            await letTimePass(shop, orderId, 2);
            await syncPayments(shop.scope);
            expect(await readPlace()).toBe(BookingState.Freed);
            expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
            expect(await readRefunds(shop, orderId)).toHaveLength(1);
            expect(
                await readMessages(shop, orderId, MessageKind.OrderCancelled),
            ).toHaveLength(1);
        }
        await expectNothingLeft(orderId);
    });

    it('keeps the reason and one log line of a cancel that stopped', async () => {
        const orderId = await paidOrder();
        await onlyRequestCancel(shop.scope).run({
            input: { orderId, person: owner, reason: 'Klant is ziek' },
        });
        const readTrace = async () => ({
            lines: await shop.scope
                .resolve<StaffService>(STAFF_MODULE)
                .listActionLogs({
                    action: StaffAction.OrderCancel,
                    subject: orderId,
                }),
            notes: await shop.scope
                .resolve<OrdersService>(ORDERS_MODULE)
                .listOrderNotes({ order_id: orderId }),
        });
        const stopped = await readTrace();
        expect(stopped.notes).toMatchObject([
            { person: owner.staffId, text: 'Klant is ziek' },
        ]);
        expect(stopped.lines).toEqual([]);
        for (let turn = 0; turn < 2; turn += 1) {
            await letTimePass(shop, orderId, 2);
            await syncPayments(shop.scope);
            const { lines, notes } = await readTrace();
            expect(notes).toHaveLength(1);
            expect(lines).toMatchObject([
                {
                    details: {
                        cause: CancelCause.Customer,
                        from: OrderState.Received,
                        refundCents: TOTAL_CENTS,
                    },
                    person: owner.staffId,
                    result: ActionResult.Done,
                },
            ]);
        }
    });

    it('refuses a change of the order during a stopped cancel', async () => {
        const orderId = await paidOrder();
        await onlyRequestCancel(shop.scope).run({ input: { orderId } });
        expect(
            (await problemOf(changeDishes(shop, owner, orderId, {})))?.code,
        ).toBe(ProblemCode.NotPossibleNow);
        expect(await countOf(orderId, AmountRowKind.Change)).toBe(0);
    });

    it('goes on when Medusa kept half a credit line', async () => {
        const orderId = await paidOrder();
        await onlyRequestCancel(shop.scope).run({ input: { orderId } });
        await shop.scope.resolve(Modules.ORDER).createOrderChange({
            change_type: OrderChangeType.CREDIT_LINE,
            order_id: orderId,
        });
        await letTimePass(shop, orderId, 2);
        await syncPayments(shop.scope);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        await expectNothingLeft(orderId);
    });

    it('goes on when Medusa gave everything, but we never heard', async () => {
        const orderId = await paidOrder();
        await sendRefund(shop.scope, {
            amountCents: TOTAL_CENTS,
            orderId,
            person: null,
            reason: '',
            source: RefundSource.System,
        });
        const [sent] = await readRefunds(shop, orderId);
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateRefundRecords({
                accepted_at: null,
                id: sent?.id ?? '',
                mollie_refund_id: null,
                state: RefundState.Requested,
            });
        await onlyRequestCancel(shop.scope).run({ input: { orderId } });
        await letTimePass(shop, orderId, 16);
        await syncPayments(shop.scope);
        const refunds = await readRefunds(shop, orderId);
        expect(refunds).toHaveLength(1);
        expect(refunds[0]?.mollie_refund_id).toBe(sent?.mollie_refund_id);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        await expectNothingLeft(orderId);
    });

    it('cancels a fulfilment that was undone on the order only', async () => {
        const orderId = await paidOrder();
        for (const step of [startPreparing, makeReady]) {
            await step(shop.scope).run({
                input: { ...askedBy(owner), orderId },
            });
        }
        const { data } = await shop.scope
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
                entity: 'order',
                fields: ['fulfillments.id'],
                filters: { id: orderId },
            });
        const [order] = OrdersWithFulfillments.parse(data);
        const items = await shop.readItems(orderId);
        await shop.scope.resolve(Modules.ORDER).cancelFulfillment({
            items: items.map(({ id, quantity }) => ({ id, quantity })),
            order_id: orderId,
            reference: Modules.FULFILLMENT,
            reference_id: order?.fulfillments[0]?.id ?? '',
        });
        await cancel(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        await expectNothingLeft(orderId);
    });

    it('frees a place while an older refund still waits', async () => {
        const orderId = await paidOrder();
        await refundPart(orderId);
        await refundPart(orderId);
        await onlyRequestCancel(shop.scope).run({ input: { orderId } });
        await letTimePass(shop, orderId, 2);
        await syncPayments(shop.scope);
        const [booking] = await shop.scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupBookings({ order_id: orderId });
        expect(booking?.state).toBe(BookingState.Freed);
        expect(await shop.readState(orderId)).toBe(OrderState.CancelRequested);
    });

    it('a payment just before the cancel is paid back too', async () => {
        const { orderId } = await shop.order(dishes());
        checked.push(orderId);
        const mollieId = await shop.answerPayment(orderId, PaymentChoice.Paid);
        await cancel(orderId);
        await shop.sendMessage(mollieId);
        await waitFor(
            'The money that goes back',
            () => readRefunds(shop, orderId),
            (found) => found.some((refund) => refund.accepted_at !== null),
        );
        await waitForState(orderId, OrderState.Cancelled);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        await expectNothingLeft(orderId);
    });
});

describe('money check 3: the same thing asked twice at once', () => {
    async function refundTwice(orderId: string, target: RefundTarget) {
        const { key } = await previewRefund(shop.scope, { orderId, target });
        const refund = () =>
            refundOrder(shop.scope, {
                ...askedBy(owner),
                orderId,
                previewKey: key,
                reason: 'Verzonnen',
                stock: [],
                target,
            });
        const { done, refused } = await together([refund, refund]);
        expect(done).toHaveLength(1);
        return refused;
    }

    it('cancels once', async () => {
        const orderId = await paidOrder();
        const { done, refused } = await together([
            () => cancel(orderId),
            () => cancel(orderId),
        ]);
        expect(done).toHaveLength(1);
        expect(refused.map(({ code }) => code)).toEqual([
            ProblemCode.AlreadyDone,
        ]);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        await expectNothingLeft(orderId);
    });

    it('a late recovery sees the completed cancellation', async () => {
        const orderId = await paidOrder();
        await cancel(orderId);
        expect(await refundAndFinish(shop.scope, orderId)).toEqual([]);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        await expectNothingLeft(orderId);
    });

    it('refunds an amount once', async () => {
        const orderId = await paidOrder();
        const refused = await refundTwice(orderId, {
            amountCents: PART_CENTS,
            what: RefundWhat.Amount,
        });
        expect(refused).toEqual([changedMeanwhile(OrderState.Received)]);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        expect((await shop.checkMoney(orderId)).backCents).toBe(PART_CENTS);
    });

    it('refunds a dish once', async () => {
        const orderId = await paidOrder();
        const lines = await readLines(shop.scope, orderId);
        const soupLine = lines.find(({ netCents }) => netCents === SOUP_CENTS);
        const refused = await refundTwice(orderId, {
            lines: [{ lineId: soupLine?.lineId ?? '', pieces: 1 }],
            what: RefundWhat.Lines,
        });
        expect(refused).toEqual([changedMeanwhile(OrderState.Received)]);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        expect((await shop.checkMoney(orderId)).backCents).toBe(SOUP_CENTS);
    });

    it('refunds everything, and cancels, once', async () => {
        const orderId = await paidOrder();
        const refused = await refundTwice(orderId, { what: RefundWhat.All });
        expect(refused).toMatchObject([
            { code: ProblemCode.ChangedMeanwhile, values: { start: null } },
        ]);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        await expectNothingLeft(orderId);
    });
});

describe('money check 3: refunds that do not go well', () => {
    it(
        'a refund without an answer is found and never sent twice',
        async () => {
            const orderId = await paidOrder();
            const mollieId = await mollieIdOf(orderId);
            await shop.mollie.answerRefunds(mollieId, RefundAnswer.NoAnswer);
            const { refunds } = await refundPart(orderId);
            expect(refunds.map(({ answer }) => answer)).toEqual([
                SentAnswer.NoAnswer,
            ]);
            expect(await shop.checkMoney(orderId)).toMatchObject({
                backCents: 0,
                onTheWayCents: PART_CENTS,
            });
            await shop.mollie.answerRefunds(mollieId, RefundAnswer.Accept);
            await letTimePass(shop, orderId, 16);
            await syncPayments(shop.scope);
            const saved = await readRefunds(shop, orderId);
            expect(saved).toHaveLength(1);
            expect(saved[0]?.accepted_at).not.toBeNull();
            expect(await shop.checkMoney(orderId)).toMatchObject({
                backCents: PART_CENTS,
                onTheWayCents: 0,
            });
        },
        LONG_TEST,
    );

    it('a refund in the queue of Mollie counts, without an alert', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.answerRefunds(mollieId, RefundAnswer.Queue);
        await refundPart(orderId);
        const [refund] = await readRefunds(shop, orderId);
        expect(refund?.state).toBe(RefundState.AtMollie);
        expect(await readAlerts(shop, orderId, AlertKind.RefundFailed)).toEqual(
            [],
        );
        await shop.mollie.finishRefund(
            mollieId,
            refund?.mollie_refund_id ?? '',
            true,
        );
        await syncPayments(shop.scope);
        const [done] = await readRefunds(shop, orderId);
        expect(done?.state).toBe(RefundState.Done);
    });

    it('a second equal refund within an hour waits', async () => {
        const orderId = await paidOrder();
        await refundPart(orderId);
        const { refunds } = await refundPart(orderId);
        expect(refunds.map(({ answer }) => answer)).toEqual([
            SentAnswer.Waiting,
        ]);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: PART_CENTS,
            onTheWayCents: PART_CENTS,
        });
        expect(await readAlerts(shop, orderId, AlertKind.RefundFailed)).toEqual(
            [],
        );
    });

    it('gives the shares back of a refusal that stopped halfway', async () => {
        const orderId = await paidOrder();
        await shop.mollie.answerRefunds(
            await mollieIdOf(orderId),
            RefundAnswer.NoAnswer,
        );
        await refundPart(orderId);
        const [refund] = await readRefunds(shop, orderId);
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateRefundRecords({
                failed_at: new Date(),
                id: refund?.id ?? '',
                state: RefundState.Failed,
            });
        const readShares = async () =>
            (await readLines(shop.scope, orderId)).reduce(
                (sum, { refunded }) => sum + refunded.netCents,
                0,
            );
        expect(await readShares()).toBe(PART_CENTS);
        for (let turn = 0; turn < 2; turn += 1) {
            await syncPayments(shop.scope);
            expect(await readShares()).toBe(0);
            expect(
                await readAlerts(shop, orderId, AlertKind.RefundFailed),
            ).toHaveLength(1);
        }
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            leftToRefundCents: TOTAL_CENTS,
        });
    });

    it('scenario 32: a refund that fails days later', async () => {
        const orderId = await paidOrder();
        await cancel(orderId);
        const [refund] = await readRefunds(shop, orderId);
        await letTimePass(shop, orderId, SOME_DAYS);
        await shop.mollie.finishRefund(
            await mollieIdOf(orderId),
            refund?.mollie_refund_id ?? '',
            false,
        );
        await syncPayments(shop.scope);
        expect(await countOf(orderId, AmountRowKind.RefundFailed)).toBe(
            TOTAL_CENTS,
        );
        expect(
            await readAlerts(shop, orderId, AlertKind.RefundFailed),
        ).toHaveLength(1);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        expect((await shop.checkMoney(orderId)).leftToRefundCents).toBe(
            TOTAL_CENTS,
        );
        const [again] = await sendRefund(shop.scope, {
            amountCents: TOTAL_CENTS,
            orderId,
            person: { id: owner.staffId, name: owner.name },
            reason: '',
            retryOf: refund?.id,
            source: RefundSource.Staff,
        });
        expect(again?.answer).toBe(SentAnswer.Accepted);
        await expectNothingLeft(orderId);
    });
});

describe('money check 3: two percentages', () => {
    it('pays the same dish again after a refund that failed', async () => {
        const orderId = await paidOrder({
            dishes: [{ dishId: dish.id, pieces: 2 }, { dishId: beer.id }],
        });
        await refundPiece(orderId, BEER_CENTS);
        const [refund] = await readRefunds(shop, orderId);
        await shop.mollie.finishRefund(
            await mollieIdOf(orderId),
            refund?.mollie_refund_id ?? '',
            false,
        );
        await syncPayments(shop.scope);
        await refundByHand(shop.scope, {
            ...askedBy(owner),
            amountCents: BEER_CENTS,
            day: dayOf(new Date()),
            orderId,
            reason: 'Aan de balie',
            triesAgain: refund?.id ?? null,
        });
        expect(await leftPerRate(orderId)).toEqual([
            [900, 2 * DISH_CENTS, 322],
        ]);
        const beerLine = (await readLines(shop.scope, orderId)).find(
            ({ netCents }) => netCents === BEER_CENTS,
        );
        expect(beerLine?.refundedPieces).toBe(1);
    });

    it('refunds a dish after a chargeback of another payment', async () => {
        const orderId = await paidOrder({ dishes: [{ dishId: dish.id }] });
        const firstId = await mollieIdOf(orderId);
        await changeDishes(shop, owner, orderId, {
            newDishes: [{ choices: [], dishId: beer.id, pieces: 1 }],
        });
        await shop.pay(orderId);
        await waitForMoney(shop, orderId, ({ openCents }) => openCents === 0);
        await shop.mollie.chargeBack(firstId, DISH_CENTS);
        await syncPayments(shop.scope);
        await syncPayments(shop.scope);
        const preview = await previewRefund(shop.scope, {
            orderId,
            target: { what: RefundWhat.All },
        });
        expect(preview.amountCents).toBe(BEER_CENTS);
        await refundPiece(orderId, BEER_CENTS);
        expect(await leftPerRate(orderId)).toEqual([]);
        await expectNothingLeft(orderId);
    });

    it('loses no cent over two chargebacks', async () => {
        const orderId = await paidOrder({
            dishes: [{ dishId: dish.id }, { dishId: beer.id }],
        });
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.chargeBack(mollieId, PART_CENTS);
        await syncPayments(shop.scope);
        await shop.mollie.chargeBack(
            mollieId,
            DISH_CENTS + BEER_CENTS - PART_CENTS,
        );
        await syncPayments(shop.scope);
        expect(await leftPerRate(orderId)).toEqual([]);
    });
});

describe('money check 3: money that moves outside the shop', () => {
    it('scenario 16: a refund at Mollie and a chargeback', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.refundOutside(mollieId, PART_CENTS);
        await syncPayments(shop.scope);
        expect(
            await readAlerts(shop, orderId, AlertKind.OutsideRefund),
        ).toHaveLength(1);
        await shop.mollie.chargeBack(mollieId, SOUP_CENTS);
        await syncPayments(shop.scope);
        expect(
            await readAlerts(shop, orderId, AlertKind.Chargeback),
        ).toHaveLength(1);
        await syncPayments(shop.scope);
        expect(await countOf(orderId, AmountRowKind.Refund)).toBe(-PART_CENTS);
        expect(await countOf(orderId, AmountRowKind.Chargeback)).toBe(
            -SOUP_CENTS,
        );
        expect(await shop.readState(orderId)).toBe(OrderState.Received);
        const left = TOTAL_CENTS - PART_CENTS - SOUP_CENTS;
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: PART_CENTS + SOUP_CENTS,
            leftToRefundCents: left,
        });
        expect(await problemOf(refundPart(orderId, left + 1))).toEqual({
            code: ProblemCode.RefundTooMuch,
            values: { maximumCents: left },
        });
    });

    it('asks to pay back what a bank returns after a cancel', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.chargeBack(mollieId, TOTAL_CENTS);
        await syncPayments(shop.scope);
        await cancel(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
        const [chargeback] = await listChargebacks(
            (await shop.newestPayment(orderId)).id,
        );
        await shop.mollie.reverseChargeback(
            mollieId,
            chargeback?.mollie_id ?? '',
        );
        await syncPayments(shop.scope);
        await syncPayments(shop.scope);
        expect(
            await readAlerts(shop, orderId, AlertKind.Chargeback),
        ).toHaveLength(2);
        expect((await readOrder(shop.scope, orderId)).attention).toEqual([
            {
                amountCents: TOTAL_CENTS,
                kind: AttentionKind.MoneyBack,
                points: null,
            },
        ]);
        expect(await readRefunds(shop, orderId)).toEqual([]);
        await refundPart(orderId, TOTAL_CENTS);
        expect((await readOrder(shop.scope, orderId)).attention).toEqual([]);
        await expectNothingLeft(orderId);
    });

    it('finishes a refund by hand of money the bank gave back', async () => {
        const orderId = await paidOrder();
        const payment = await shop.newestPayment(orderId);
        await shop.mollie.chargeBack(payment.mollie_id, TOTAL_CENTS);
        await syncPayments(shop.scope);
        await cancel(orderId);
        const [chargeback] = await listChargebacks(payment.id);
        await shop.mollie.reverseChargeback(
            payment.mollie_id,
            chargeback?.mollie_id ?? '',
        );
        await syncPayments(shop.scope);
        const [piece] = splitOutsideRefund(
            TOTAL_CENTS,
            0,
            await readLines(shop.scope, orderId),
        );
        const now = new Date();
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createRefundRecords({
                accepted_at: now,
                amount_cents: TOTAL_CENTS,
                done_at: now,
                key: `stopped-by-hand:${orderId}`,
                lines: piece?.lines,
                mollie_payment_id: payment.id,
                order_id: orderId,
                purpose: RefundPurpose.Order,
                requested_at: now,
                source: RefundSource.Staff,
                state: RefundState.Done,
                way: RefundWay.ByHand,
            });
        for (let turn = 0; turn < 2; turn += 1) {
            await syncPayments(shop.scope);
            expect(await countOf(orderId, AmountRowKind.Refund)).toBe(
                -TOTAL_CENTS,
            );
            await expectNothingLeft(orderId);
        }
    });

    it('scenarios 13 and 40: the older payment goes back by itself', async () => {
        const { orderId } = await shop.order(dishes());
        checked.push(orderId);
        const oldId = await shop.answerPayment(orderId, PaymentChoice.Late);
        const { id, pay_address: oldAddress } =
            await shop.newestPayment(orderId);
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateMolliePayments({
                id,
                state: PaymentState.Replaced,
                pay_address: null,
                ended_at: new Date(),
            });
        await retryPayment(shop.scope, {
            actor: { kind: ActorKind.Guest },
            cardToken: null,
            channel: Channel.Site,
            expectedOpenCents: (await readOrderMoney(shop.scope, orderId))
                .openCents,
            key: crypto.randomUUID(),
            method: PayMethod.CreditCard,
            orderId,
        });
        const [old] = await readPayments(shop, orderId);
        expect(old?.state).toBe(PaymentState.Replaced);
        await shop.pay(orderId);
        await waitForState(orderId, OrderState.Received);
        await shop.mollie.answer(oldAddress ?? '', PaymentChoice.Paid);
        await shop.sendMessage(oldId);
        await waitFor(
            'The payment that goes back',
            () => readRefunds(shop, orderId),
            (found) => found.some((refund) => refund.accepted_at !== null),
        );
        await waitForMessage(shop, orderId, MessageKind.PaymentReturned);
        await waitForAlert(shop, orderId, AlertKind.PaymentSentBack);
        expect(await countOf(orderId, AmountRowKind.Sale)).toBe(TOTAL_CENTS);
        expect(await countOf(orderId, AmountRowKind.Refund)).toBe(0);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            leftToRefundCents: TOTAL_CENTS,
            paidCents: TOTAL_CENTS,
        });
        await cancel(orderId);
        await expectNothingLeft(orderId);
    });

    async function paidTwice(): Promise<string> {
        const { orderId } = await shop.order(dishes());
        checked.push(orderId);
        const oldId = await shop.answerPayment(orderId, PaymentChoice.Late);
        const { id, pay_address: oldAddress } =
            await shop.newestPayment(orderId);
        await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateMolliePayments({
                id,
                state: PaymentState.Replaced,
                pay_address: null,
                ended_at: new Date(),
            });
        await retryPayment(shop.scope, {
            actor: { kind: ActorKind.Guest },
            cardToken: null,
            channel: Channel.Site,
            expectedOpenCents: (await readOrderMoney(shop.scope, orderId))
                .openCents,
            key: crypto.randomUUID(),
            method: PayMethod.CreditCard,
            orderId,
        });
        await shop.mollie.answer(oldAddress ?? '', PaymentChoice.Paid);
        const newId = await shop.answerPayment(orderId, PaymentChoice.Paid);
        await Promise.all([shop.sendMessage(oldId), shop.sendMessage(newId)]);
        await waitFor(
            'The message to the customer',
            () => readMessages(shop, orderId, MessageKind.PaymentReturned),
            (found) => found.length === 1,
        );
        return orderId;
    }

    it('tells of a payment that went back when the shop stopped', async () => {
        const orderId = await paidTwice();
        await waitForAlert(shop, orderId, AlertKind.PaymentSentBack);
        const told = await Promise.all([
            readMessages(shop, orderId, MessageKind.PaymentReturned),
            readAlerts(shop, orderId, AlertKind.PaymentSentBack),
        ]);
        await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .deleteMessages(told.flat().map(({ id }) => id));
        await letTimePass(shop, orderId, 2);
        for (let turn = 0; turn < 2; turn += 1) {
            await syncPayments(shop.scope);
            expect(
                await readMessages(shop, orderId, MessageKind.PaymentReturned),
            ).toHaveLength(1);
            expect(
                await readAlerts(shop, orderId, AlertKind.PaymentSentBack),
            ).toHaveLength(1);
            expect(await readRefunds(shop, orderId)).toHaveLength(1);
        }
    });

    it('scenario 40: two payments paid at once count as one', async () => {
        const orderId = await paidTwice();
        const payments = await readPayments(shop, orderId);
        expect(payments.map(({ outcome }) => outcome).toSorted()).toEqual([
            PaymentOutcome.Booked,
            PaymentOutcome.PaidBack,
        ]);
        expect(await readRefunds(shop, orderId)).toHaveLength(1);
        await waitFor(
            'The alert to staff',
            () => readAlerts(shop, orderId, AlertKind.PaymentSentBack),
            (found) => found.length === 1,
        );
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            leftToRefundCents: TOTAL_CENTS,
            openCents: 0,
            paidCents: TOTAL_CENTS,
        });
    });

    it('scenario 41: a refund at Mollie just before one of ours', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.refundOutside(mollieId, 1000);
        await refundPart(orderId, SOUP_CENTS);
        await syncPayments(shop.scope);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 1000 + SOUP_CENTS,
            leftToRefundCents: TOTAL_CENTS - 1000 - SOUP_CENTS,
        });
        expect(await readRefunds(shop, orderId)).toHaveLength(2);
    });

    it('scenario 41: a chargeback that is reversed weeks later', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        await shop.mollie.chargeBack(mollieId, TOTAL_CENTS);
        await syncPayments(shop.scope);
        expect((await shop.checkMoney(orderId)).backCents).toBe(TOTAL_CENTS);
        const payment = await shop.newestPayment(orderId);
        const [chargeback] = await listChargebacks(payment.id);
        await shop.mollie.reverseChargeback(
            mollieId,
            chargeback?.mollie_id ?? '',
        );
        for (const work of await planOpenChargebacks(shop.scope)) {
            await work();
        }
        expect(await countOf(orderId, AmountRowKind.ChargebackReversed)).toBe(
            TOTAL_CENTS,
        );
        const [reversed] = await listChargebacks(payment.id);
        expect(reversed?.reversed_on).toBe(dayOf(new Date()));
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            leftToRefundCents: TOTAL_CENTS,
            openCents: 0,
        });
    });
});

describe('money check 3: the shop stops halfway', () => {
    it('books a reversal of which the rows failed the first time', async () => {
        const orderId = await paidOrder();
        const mollieId = await mollieIdOf(orderId);
        const { id: paymentId } = await shop.newestPayment(orderId);
        await shop.mollie.chargeBack(mollieId, TOTAL_CENTS);
        await syncPayments(shop.scope);
        const [chargeback] = await listChargebacks(paymentId);
        await shop.mollie.reverseChargeback(
            mollieId,
            chargeback?.mollie_id ?? '',
        );
        const failing = vi
            .spyOn(
                shop.scope.resolve<LedgerService>(LEDGER_MODULE),
                'createAmountRows',
            )
            .mockRejectedValue(new Error('Verzonnen'));
        await expect(syncPayments(shop.scope)).rejects.toThrow();
        failing.mockRestore();
        expect((await listChargebacks(paymentId))[0]?.reversed_on).toBeNull();
        await syncPayments(shop.scope);
        expect(await countOf(orderId, AmountRowKind.ChargebackReversed)).toBe(
            TOTAL_CENTS,
        );
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: 0,
            openCents: 0,
        });
    });
});

describe('money check 3: after a change of the order', () => {
    async function dearerOrder(): Promise<string> {
        const orderId = await paidOrder({ dishes: [{ dishId: dish.id }] });
        await changeDishes(shop, owner, orderId, {
            newDishes: [{ choices: [], dishId: soup.id, pieces: 1 }],
        });
        expect((await shop.checkMoney(orderId)).openCents).toBe(SOUP_CENTS);
        return orderId;
    }

    it('scenario 31: a refund takes the newest payment first', async () => {
        const orderId = await dearerOrder();
        await shop.pay(orderId);
        await waitForMoney(shop, orderId, ({ openCents }) => openCents === 0);
        await refundPart(orderId, SOUP_CENTS + PART_CENTS);
        const [first, second] = await readPayments(shop, orderId);
        const refunds = await readRefunds(shop, orderId);
        const backOf = (id: string | undefined) =>
            refunds
                .filter((refund) => refund.mollie_payment_id === id)
                .map((refund) => refund.amount_cents);
        expect(backOf(second?.id)).toEqual([SOUP_CENTS]);
        expect(backOf(first?.id)).toEqual([PART_CENTS]);
    });

    it('scenario 39: a cheaper order goes down once, then to zero', async () => {
        const orderId = await paidOrder();
        const lines = await readLines(shop.scope, orderId);
        const soupLine = lines.find(({ netCents }) => netCents === SOUP_CENTS);
        await changeDishes(shop, owner, orderId, {
            lines: [{ lineId: soupLine?.lineId ?? '', pieces: 0 }],
        });
        expect(await countOf(orderId, AmountRowKind.Change)).toBe(-SOUP_CENTS);
        expect(await countOf(orderId, AmountRowKind.Refund)).toBe(0);
        expect(await shop.checkMoney(orderId)).toMatchObject({
            backCents: SOUP_CENTS,
            leftToRefundCents: DISH_CENTS,
            openCents: 0,
        });
        await cancel(orderId);
        await expectNothingLeft(orderId);
    });

    it('scenario 46: only the open difference is taken back', async () => {
        const orderId = await dearerOrder();
        const step = () => ({ input: { ...askedBy(owner), orderId } });
        await startPreparing(shop.scope).run(step());
        await makeReady(shop.scope).run(step());
        const pickup = shop.scope.resolve<PickupService>(PICKUP_MODULE);
        const [booking] = await pickup.listPickupBookings({
            order_id: orderId,
        });
        await pickup.updatePickupBookings({
            ends_at: addMinutes(new Date(), -1),
            id: booking?.id ?? '',
            starts_at: addMinutes(new Date(), -16),
        });
        await notPickedUp(shop.scope, { ...askedBy(owner), orderId });
        expect(await countOf(orderId, AmountRowKind.Reversed)).toBe(
            -SOUP_CENTS,
        );
        expect(await shop.checkMoney(orderId)).toMatchObject({
            openCents: 0,
            paidCents: DISH_CENTS,
        });
        const rows = await readRows(shop.scope, orderId);
        const days = rows
            .filter(({ kind }) => kind === AmountRowKind.Reversed)
            .map((row) => row.tax_day);
        expect(days.every((day) => day >= dayOf(new Date()))).toBe(true);
    });
});

describe('the figures of all these orders', () => {
    it('are the same per month as in one time', async () => {
        const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
        const records = await orders.listOrderRecords(
            {},
            { select: ['id', 'placed_at'] },
        );
        await orders.updateOrderRecords(
            records.map(({ id, placed_at }, place) => ({
                id,
                placed_at: subDays(placed_at, place * 13),
            })),
        );
        const now = new Date();
        const inOneTime = addUpFigures(
            await readCountedOrders(shop.scope, {
                date: ReportDate.OrderDay,
                period: { from: '2020-01-01', to: dayOf(now) },
                placedBefore: null,
            }),
            now,
        );
        expect(await readFigures(shop.scope, null, now)).toEqual(inOneTime);
        expect(inOneTime.refundedCents).toBeGreaterThan(0);
        expect(inOneTime.totalOrders).toBeGreaterThan(1);
    });
});
