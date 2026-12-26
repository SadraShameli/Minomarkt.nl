import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { addMinutes, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';
import { subDays } from 'date-fns';

import { withOrderLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { LEDGER_MODULE } from '../../modules/ledger/index.ts';
import type { LedgerService } from '../../modules/ledger/service.ts';
import { MollieResult, readRefund } from '../../modules/mollie/client.ts';
import { RefundStatus } from '../../modules/mollie/schemas.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { raiseOrderAlerts, sendAlerts } from '../orders/alerts.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import {
    rowsOfSource,
    type StoredRow,
} from '../place/write-amount-rows.ts';
import { bookRefund } from '../refunds/book-refund.ts';
import type { RefundRow } from '../refunds/refund-shares.ts';
import {
    refundFailedAlert,
    sendRefund,
    sendSavedRefunds,
} from '../refunds/send-refund.ts';
import type { AttemptRow } from './attempts.ts';
import { returnPayment } from './return-payment.ts';

const AGAIN_AFTER_NO_ANSWER_MINUTES = 15;
const AGAIN_AFTER_WAITING_MINUTES = 60;
const TELL_NO_ANSWER_MINUTES = 20;
const DAYS_TO_LOOK_FOR_CHANGES = 30;
const FAILED_LATER = 'Mollie heeft de terugbetaling later afgekeurd.';
const NO_ANSWER = 'Mollie geeft geen antwoord.';
const NO_ANSWER_EVENT = 'no_answer';

export type SyncWork = () => Promise<unknown>;

interface RefundEnd {
    readonly orderId: string;
    readonly refundId: string;
    readonly state: typeof RefundState.Done | typeof RefundState.Failed;
}

function paymentsOf(scope: MedusaContainer): PaymentsService {
    return scope.resolve<PaymentsService>(PAYMENTS_MODULE);
}

export function isDueAgain(
    { requested_at: requestedAt, state, tried_at: triedAt }: Pick<
        RefundRow,
        'requested_at' | 'state' | 'tried_at'
    >,
    now: Date,
): boolean {
    const last = new Date(triedAt ?? requestedAt);
    switch (state) {
        case RefundState.Requested:
            return addMinutes(last, AGAIN_AFTER_NO_ANSWER_MINUTES) <= now;
        case RefundState.Waiting:
            return addMinutes(last, AGAIN_AFTER_WAITING_MINUTES) <= now;
        default:
            return false;
    }
}

export function endOfRefund(status: RefundStatus): RefundEnd['state'] | null {
    switch (status) {
        case RefundStatus.Refunded:
            return RefundState.Done;
        case RefundStatus.Failed:
        case RefundStatus.Canceled:
            return RefundState.Failed;
        default:
            return null;
    }
}

const saveEnd = createStep(
    'save-end-of-refund',
    async ({ orderId, refundId, state }: RefundEnd, { container }) => {
        const payments = paymentsOf(container);
        const [refund] = await payments.listRefundRecords(
            { id: refundId },
            { take: 1 },
        );
        const record = await readRecord(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        const hasFailed = state === RefundState.Failed;
        if (refund?.state === RefundState.Failed && hasFailed) {
            return new StepResponse(
                [refundFailedAlert(record, refund, FAILED_LATER)],
                null,
            );
        }
        if (refund?.state !== RefundState.AtMollie) {
            return new StepResponse([], null);
        }
        const now = new Date();
        await payments.updateRefundRecords({
            id: refundId,
            state,
            ...(hasFailed ? { failed_at: now } : { done_at: now }),
        });
        return new StepResponse(
            hasFailed ? [refundFailedAlert(record, refund, FAILED_LATER)] : [],
            refundId,
        );
    },
    async (refundId, { container }) => {
        if (refundId) {
            await paymentsOf(container).updateRefundRecords({
                id: refundId,
                state: RefundState.AtMollie,
                done_at: null,
                failed_at: null,
            });
        }
    },
);

const endRefund = createWorkflow(
    'end-refund',
    (input: WorkflowData<RefundEnd>) => {
        withOrderLock(input.orderId, () => {
            const alerts = saveEnd(input);
            raiseOrderAlerts(alerts);
            bookRefund.runAsStep({ input: { refundId: input.refundId } });
        });
        return new WorkflowResponse(input.refundId);
    },
);

async function checkRefund(
    scope: MedusaContainer,
    refund: RefundRow,
    payment: AttemptRow | undefined,
): Promise<void> {
    if (!payment?.mollie_id || refund.mollie_refund_id === null) {
        throw new Error(`Refund ${refund.id} has no number of Mollie.`);
    }
    const answer = await readRefund(payment.mollie_id, refund.mollie_refund_id);
    if (answer.result === MollieResult.NoAnswer) {
        throwProblem(ProblemCode.PaymentUnanswered, {});
    }
    const state =
        answer.result === MollieResult.Done
            ? endOfRefund(answer.value.status)
            : RefundState.Failed;
    if (state !== null) {
        await endRefund(scope).run({
            input: { orderId: refund.order_id, refundId: refund.id, state },
        });
    }
}

async function tellNoAnswer(
    scope: MedusaContainer,
    refundId: string,
): Promise<void> {
    const [refund] = await paymentsOf(scope).listRefundRecords(
        { id: refundId },
        { take: 1 },
    );
    if (
        refund?.state !== RefundState.Requested ||
        addMinutes(new Date(refund.requested_at), TELL_NO_ANSWER_MINUTES) >
            new Date()
    ) {
        return;
    }
    const record = await readRecord(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        refund.order_id,
    );
    await sendAlerts(scope, [
        refundFailedAlert(
            record,
            refund,
            NO_ANSWER,
            `${refund.id}:${NO_ANSWER_EVENT}`,
        ),
    ]);
}

async function sendAgain(
    scope: MedusaContainer,
    refund: RefundRow,
    payment: AttemptRow | undefined,
): Promise<void> {
    if (payment?.outcome === PaymentOutcome.PaidBack) {
        await returnPayment(scope, {
            orderId: refund.order_id,
            paymentId: payment.id,
        });
    } else {
        await sendSavedRefunds(scope, [refund.id]);
    }
    await tellNoAnswer(scope, refund.id);
}

export async function planRefunds(
    scope: MedusaContainer,
): Promise<SyncWork[]> {
    const payments = paymentsOf(scope);
    const refunds = await payments.listRefundRecords(
        {
            state: [
                RefundState.Requested,
                RefundState.Waiting,
                RefundState.AtMollie,
            ],
        },
        { order: { requested_at: 'ASC' } },
    );
    const attempts = await payments.listMolliePayments({
        id: refunds.flatMap(({ mollie_payment_id: id }) => (id ? [id] : [])),
    });
    const now = new Date();
    return refunds.flatMap((refund) => {
        const payment = attempts.find(
            ({ id }) => id === refund.mollie_payment_id,
        );
        if (refund.state === RefundState.AtMollie) {
            return [() => checkRefund(scope, refund, payment)];
        }
        return isDueAgain(refund, now)
            ? [() => sendAgain(scope, refund, payment)]
            : [];
    });
}

export function failedWithoutRows(
    refunds: readonly RefundRow[],
    rows: readonly StoredRow[],
): RefundRow[] {
    return refunds.filter(
        ({ id }) =>
            rowsOfSource(rows, AmountRowKind.Refund, id).length > 0 &&
            rowsOfSource(rows, AmountRowKind.RefundFailed, id).length === 0,
    );
}

export async function planFailedRefunds(
    scope: MedusaContainer,
): Promise<SyncWork[]> {
    const refunds = await paymentsOf(scope).listRefundRecords({
        state: RefundState.Failed,
        failed_at: { $gte: subDays(new Date(), DAYS_TO_LOOK_FOR_CHANGES) },
    });
    const rows = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listAmountRows({
            kind: [AmountRowKind.Refund, AmountRowKind.RefundFailed],
            order_id: [...new Set(refunds.map((refund) => refund.order_id))],
        });
    return failedWithoutRows(refunds, rows).map(
        ({ id: refundId, order_id: orderId }) =>
            () =>
                endRefund(scope).run({
                    input: { orderId, refundId, state: RefundState.Failed },
                }),
    );
}

export function givenWithoutRows(
    refunds: readonly RefundRow[],
    rows: readonly StoredRow[],
): RefundRow[] {
    return refunds.filter(
        ({ id }) => rowsOfSource(rows, AmountRowKind.Refund, id).length === 0,
    );
}

export async function planRefundsByHand(
    scope: MedusaContainer,
): Promise<SyncWork[]> {
    const refunds = await paymentsOf(scope).listRefundRecords({
        purpose: RefundPurpose.Order,
        requested_at: { $gte: subDays(new Date(), DAYS_TO_LOOK_FOR_CHANGES) },
        state: RefundState.Done,
        way: RefundWay.ByHand,
    });
    const orderIds = [...new Set(refunds.map((refund) => refund.order_id))];
    const [rows, cancelled] = await Promise.all([
        scope.resolve<LedgerService>(LEDGER_MODULE).listAmountRows({
            kind: AmountRowKind.Refund,
            order_id: orderIds,
        }),
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { order_id: orderIds, state: OrderState.Cancelled },
                { select: ['id', 'order_id'] },
            ),
    ]);
    const closed = new Set(cancelled.map((record) => record.order_id));
    return givenWithoutRows(refunds, rows)
        .filter((refund) => !closed.has(refund.order_id))
        .map(
            ({ id: refundId, order_id: orderId }) =>
                () =>
                    endRefund(scope).run({
                        input: { orderId, refundId, state: RefundState.Done },
                    }),
        );
}

export async function planReturns(
    scope: MedusaContainer,
): Promise<SyncWork[]> {
    const payments = paymentsOf(scope);
    const returned = await payments.listMolliePayments({
        outcome: PaymentOutcome.PaidBack,
        paid_at: { $gte: subDays(new Date(), DAYS_TO_LOOK_FOR_CHANGES) },
    });
    const refunds = await payments.listRefundRecords({
        mollie_payment_id: returned.map(({ id }) => id),
    });
    const known = new Set(refunds.map((refund) => refund.mollie_payment_id));
    return returned
        .filter(({ id }) => !known.has(id))
        .map(
            ({ id, order_id: orderId }) =>
                () =>
                    returnPayment(scope, { orderId, paymentId: id }),
        );
}

export function wasRefused(
    refunds: readonly RefundRow[],
    since: Date | null,
): boolean {
    return refunds.some(
        ({ failed_at: failedAt, id, state }) =>
            state === RefundState.Failed &&
            (since === null ||
                (failedAt !== null && new Date(failedAt) >= since)) &&
            !refunds.some(
                (other) =>
                    other.retry_of === id &&
                    other.state !== RefundState.Failed,
            ),
    );
}

async function payDifference(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const refunds = await paymentsOf(scope).listRefundRecords({
        order_id: orderId,
        purpose: RefundPurpose.Difference,
    });
    const [record, money] = await Promise.all([
        readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId),
        readOrderMoney(scope, orderId),
    ]);
    const amountCents = Math.min(
        money.owedDifferenceCents,
        money.leftToRefundCents,
    );
    if (
        amountCents === 0 ||
        record.state === OrderState.CancelRequested ||
        wasRefused(refunds, null)
    ) {
        return;
    }
    await sendRefund(scope, {
        orderId,
        amountCents,
        source: RefundSource.System,
        person: null,
        reason: '',
    });
}

export async function planDifferences(
    scope: MedusaContainer,
): Promise<SyncWork[]> {
    const rows = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listAmountRows(
            {
                kind: AmountRowKind.Change,
                net_cents: { $lt: 0 },
                booked_on: {
                    $gte: dayOf(
                        subDays(new Date(), DAYS_TO_LOOK_FOR_CHANGES),
                    ),
                },
            },
            { select: ['id', 'order_id'] },
        );
    return [...new Set(rows.map((row) => row.order_id))].map(
        (orderId) => () => payDifference(scope, orderId),
    );
}
