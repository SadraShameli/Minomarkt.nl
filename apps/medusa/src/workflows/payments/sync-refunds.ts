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

import { throwProblem } from '~/lib/problem';
import { LEDGER_MODULE } from '~/modules/ledger/index';
import type { LedgerService } from '~/modules/ledger/service';
import { MollieResult, readRefund } from '~/modules/mollie/client';
import { RefundStatus } from '~/modules/mollie/schemas';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import {
    type OrderAlert,
    raiseOrderAlerts,
    sendAlerts,
} from '~/workflows/orders/alerts';
import { withMoneyFirst } from '~/workflows/orders/whole-order';
import { readOrderRecord } from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';
import type { LineRow } from '~/workflows/place/save-line-amounts';
import {
    readRows,
    rowsOfSource,
    standingRows,
    type StoredRow,
} from '~/workflows/place/write-amount-rows';
import { bookRefund } from '~/workflows/refunds/book-refund';
import { tellMedusa } from '~/workflows/refunds/refund-by-hand';
import {
    areSharesRight,
    readRefundRecord,
    type RefundRow,
    sharesOf,
} from '~/workflows/refunds/refund-shares';
import { returnedCentsOwed } from '~/workflows/refunds/returned-money';
import {
    reasonOfFailure,
    refundFailedAlert,
    sendRefund,
    sendSavedRefunds,
} from '~/workflows/refunds/send-refund';

import type { AttemptRow } from './attempts';
import { keyOfToldReturn, returnPayment } from './return-payment';

const AGAIN_AFTER_NO_ANSWER_MINUTES = 16;
const AGAIN_AFTER_WAITING_MINUTES = 60;
const TELL_NO_ANSWER_MINUTES = 20;
const DAYS_TO_LOOK_FOR_CHANGES = 30;
const NO_ANSWER = 'Mollie geeft geen antwoord.';
const NO_ANSWER_EVENT = 'no_answer';

const CAN_HAVE_FAILED: ReadonlySet<RefundState> = new Set([
    RefundState.AtMollie,
    RefundState.Failed,
]);

const SENT_BACK: ReadonlySet<RefundState> = new Set([
    RefundState.AtMollie,
    RefundState.Done,
]);

export type SyncWork = () => Promise<unknown>;

interface RefundEnd {
    readonly orderId: string;
    readonly refundId: string;
    readonly state: typeof RefundState.Done | typeof RefundState.Failed;
}

function keyOfReturn({
    id: refundId,
    order_id: orderId,
}: Pick<RefundRow, 'id' | 'order_id'>): string {
    return keyOfToldReturn({ orderId, refundId });
}

function paymentsOf(scope: MedusaContainer): PaymentsService {
    return scope.resolve<PaymentsService>(PAYMENTS_MODULE);
}

export function isDueAgain(
    {
        requested_at: requestedAt,
        state,
        tried_at: triedAt,
    }: Pick<RefundRow, 'requested_at' | 'state' | 'tried_at'>,
    now: Date,
): boolean {
    const last = new Date(triedAt ?? requestedAt);
    switch (state) {
        case RefundState.Requested: {
            return addMinutes(last, AGAIN_AFTER_NO_ANSWER_MINUTES) <= now;
        }
        case RefundState.Waiting: {
            return addMinutes(last, AGAIN_AFTER_WAITING_MINUTES) <= now;
        }
        case RefundState.AtMollie:
        case RefundState.Done:
        case RefundState.Failed: {
            return false;
        }
    }
}

export function endOfRefund(status: RefundStatus): RefundEnd['state'] | null {
    switch (status) {
        case RefundStatus.Refunded: {
            return RefundState.Done;
        }
        case RefundStatus.Failed:
        case RefundStatus.Canceled: {
            return RefundState.Failed;
        }
        case RefundStatus.Queued:
        case RefundStatus.Pending:
        case RefundStatus.Processing: {
            return null;
        }
    }
}

const planEndAlert = createStep(
    'plan-alert-of-failed-refund',
    async ({ orderId, refundId, state }: RefundEnd, { container }) => {
        const refund = await readRefundRecord(container, refundId);
        if (
            state !== RefundState.Failed ||
            !CAN_HAVE_FAILED.has(refund.state)
        ) {
            return new StepResponse<OrderAlert[]>([]);
        }
        const record = await readOrderRecord(container, orderId);
        return new StepResponse<OrderAlert[]>([
            refundFailedAlert(record, refund, reasonOfFailure(refund)),
        ]);
    },
);

const saveEnd = createStep(
    'save-end-of-refund',
    async ({ refundId, state }: RefundEnd, { container }) => {
        const payments = paymentsOf(container);
        const { state: before } = await readRefundRecord(container, refundId);
        if (before !== RefundState.AtMollie) {
            return new StepResponse<null, string | null>(null, null);
        }
        const now = new Date();
        await payments.updateRefundRecords({
            id: refundId,
            state,
            ...(state === RefundState.Failed
                ? { failed_at: now }
                : { done_at: now }),
        });
        return new StepResponse<null, string | null>(null, refundId);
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
        withMoneyFirst(input.orderId, () => {
            raiseOrderAlerts(planEndAlert(input));
            saveEnd(input);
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
    const refund = await readRefundRecord(scope, refundId);
    if (
        refund.state !== RefundState.Requested ||
        addMinutes(new Date(refund.requested_at), TELL_NO_ANSWER_MINUTES) >
            new Date()
    ) {
        return;
    }
    const record = await readOrderRecord(scope, refund.order_id);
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
    await (payment?.outcome === PaymentOutcome.PaidBack
        ? returnPayment(scope, {
              orderId: refund.order_id,
              paymentId: payment.id,
          })
        : sendSavedRefunds(scope, [refund.id]));
    await tellNoAnswer(scope, refund.id);
}

export async function planRefunds(scope: MedusaContainer): Promise<SyncWork[]> {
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

export function unfinishedFailures(
    refunds: readonly RefundRow[],
    rows: readonly StoredRow[],
    lines: readonly LineRow[],
): RefundRow[] {
    const failed = refunds
        .filter(({ state }) => state === RefundState.Failed)
        .toSorted(
            (one, other) =>
                (one.failed_at?.getTime() ?? 0) -
                (other.failed_at?.getTime() ?? 0),
        );
    const last = failed.findLast((refund) => sharesOf(refund).length > 0);
    return failed.filter(
        (refund) =>
            (refund === last && !areSharesRight(lines, refunds)) ||
            (rowsOfSource(rows, AmountRowKind.Refund, refund.id).length > 0 &&
                rowsOfSource(rows, AmountRowKind.RefundFailed, refund.id)
                    .length === 0),
    );
}

export async function planFailedRefunds(
    scope: MedusaContainer,
): Promise<SyncWork[]> {
    const payments = paymentsOf(scope);
    const failed = await payments.listRefundRecords(
        {
            state: RefundState.Failed,
            failed_at: {
                $gte: subDays(new Date(), DAYS_TO_LOOK_FOR_CHANGES),
            },
        },
        { select: ['id', 'order_id'] },
    );
    const orderIds = [...new Set(failed.map((refund) => refund.order_id))];
    const [refunds, rows, lines] = await Promise.all([
        payments.listRefundRecords({ order_id: orderIds }),
        scope.resolve<LedgerService>(LEDGER_MODULE).listAmountRows({
            kind: [AmountRowKind.Refund, AmountRowKind.RefundFailed],
            order_id: orderIds,
        }),
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderLineAmounts({ order_id: orderIds }),
    ]);
    return orderIds.flatMap((orderId) =>
        unfinishedFailures(
            refunds.filter((refund) => refund.order_id === orderId),
            rows,
            lines.filter((line) => line.order_id === orderId),
        ).map(
            ({ id: refundId }) =>
                () =>
                    endRefund(scope).run({
                        input: { orderId, refundId, state: RefundState.Failed },
                    }),
        ),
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
            order_id: orderIds,
        }),
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { order_id: orderIds, state: OrderState.Cancelled },
                { select: ['id', 'order_id'] },
            ),
    ]);
    const standing = standingRows(rows);
    const closed = new Set(
        cancelled
            .map((record) => record.order_id)
            .filter(
                (orderId) =>
                    standing
                        .filter((row) => row.order_id === orderId)
                        .reduce((sum, row) => sum + row.net_cents, 0) <= 0,
            ),
    );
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

export async function planUntoldRefunds(
    scope: MedusaContainer,
    settled: Date,
): Promise<SyncWork[]> {
    const refunds = await paymentsOf(scope).listRefundRecords(
        {
            cash_payment_id: { $ne: null },
            refund_id: null,
            requested_at: {
                $gte: subDays(settled, DAYS_TO_LOOK_FOR_CHANGES),
                $lte: settled,
            },
            state: RefundState.Done,
            way: RefundWay.ByHand,
        },
        { select: ['id', 'order_id'] },
    );
    return refunds.map(
        ({ id: refundId, order_id: orderId }) =>
            () =>
                tellMedusa(scope, { orderId, refundId }),
    );
}

export function untoldReturns(
    refunds: readonly RefundRow[],
    toldKeys: ReadonlySet<string>,
    settled: Date,
): RefundRow[] {
    return refunds.filter(
        (refund) =>
            refund.source === RefundSource.System &&
            SENT_BACK.has(refund.state) &&
            refund.accepted_at !== null &&
            new Date(refund.accepted_at) <= settled &&
            !toldKeys.has(keyOfReturn(refund)),
    );
}

export async function planReturns(
    scope: MedusaContainer,
    settled: Date,
): Promise<SyncWork[]> {
    const payments = paymentsOf(scope);
    const since = subDays(new Date(), DAYS_TO_LOOK_FOR_CHANGES);
    const accepted = await payments.listRefundRecords(
        { accepted_at: { $gte: since }, source: RefundSource.System },
        { select: ['id', 'mollie_payment_id'] },
    );
    const returned = await payments.listMolliePayments({
        outcome: PaymentOutcome.PaidBack,
        $or: [
            { paid_at: { $gte: since } },
            {
                id: accepted.flatMap(({ mollie_payment_id: id }) =>
                    id ? [id] : [],
                ),
            },
        ],
    });
    const refunds = await payments.listRefundRecords({
        mollie_payment_id: returned.map(({ id }) => id),
    });
    const told = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            { key: refunds.map(keyOfReturn) },
            { select: ['id', 'key'] },
        );
    const known = new Set(refunds.map((refund) => refund.mollie_payment_id));
    const untold = new Set(
        untoldReturns(
            refunds,
            new Set(told.map(({ key }) => key)),
            settled,
        ).map((refund) => refund.mollie_payment_id),
    );
    return returned
        .filter(({ id }) => !known.has(id) || untold.has(id))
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
            refunds.every(
                (other) =>
                    other.retry_of !== id || other.state === RefundState.Failed,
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
    const online = await paymentsOf(scope).listMolliePayments(
        { order_id: orderId },
        { select: ['id'] },
    );
    const [record, money, ledger, chargebacks] = await Promise.all([
        readOrderRecord(scope, orderId),
        readOrderMoney(scope, orderId),
        readRows(scope, orderId),
        paymentsOf(scope).listChargebacks({
            mollie_payment_id: online.map(({ id }) => id),
        }),
    ]);
    const returned = { chargebacks, ledger, refunds };
    const amountCents = Math.min(
        money.owedDifferenceCents - returnedCentsOwed(returned),
        money.leftToRefundCents,
    );
    if (
        amountCents <= 0 ||
        record.state === OrderState.CancelRequested ||
        wasRefused(refunds, null)
    ) {
        return;
    }
    await sendRefund(scope, {
        orderId,
        amountCents,
        onlyOwed: true,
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
                    $gte: dayOf(subDays(new Date(), DAYS_TO_LOOK_FOR_CHANGES)),
                },
            },
            { select: ['id', 'order_id'] },
        );
    return [...new Set(rows.map((row) => row.order_id))].map(
        (orderId) => () => payDifference(scope, orderId),
    );
}
