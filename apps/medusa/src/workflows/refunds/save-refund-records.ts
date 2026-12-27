import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    type OrderedLine,
    refundAmounts,
    type RefundPart,
} from '@minomarkt/money';
import { momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Day } from '@minomarkt/shared/shapes/basics';
import {
    type RefundTarget,
    RefundWhat,
    type SendRefundInput,
} from '@minomarkt/shared/shapes/refund';
import {
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '~/lib/problem';
import { refundKey, returnKey } from '~/modules/mollie/schemas';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import type { StockBack } from '~/modules/payments/stock-back';
import { refuseOrder } from '~/workflows/place/change-state';
import {
    type OrderMoney,
    readOrderMoney,
} from '~/workflows/place/read-order-money';

import { readCodedLines } from './coded-lines';
import {
    type RefundRow,
    restoreLines,
    saveRefundedShares,
    type SharedColumns,
    sharesOf,
} from './refund-shares';

const REFUND_ID = 'refrec';
const MIDDLE_OF_THE_DAY = '12:00';

interface SavedRecords {
    readonly refundIds: string[];
    readonly before: readonly SharedColumns[];
}

export interface RefundToSave extends SendRefundInput {
    readonly byHandOn?: Day;
    readonly onlyOwed?: true;
    readonly stockBack?: StockBack;
}

export interface PaymentToReturn {
    readonly orderId: string;
    readonly paymentId: string;
}

export function targetOf(
    { amountCents = 0, lines, onlyOwed }: RefundToSave,
    {
        leftToRefundCents,
        owedDifferenceCents,
    }: Pick<OrderMoney, 'leftToRefundCents' | 'owedDifferenceCents'>,
): RefundTarget {
    if (lines !== undefined) {
        return { what: RefundWhat.Lines, lines };
    }
    return {
        what: RefundWhat.Amount,
        amountCents: onlyOwed
            ? Math.min(amountCents, leftToRefundCents, owedDifferenceCents)
            : amountCents,
    };
}

export function divideRefund(
    target: RefundTarget,
    money: OrderMoney,
    lines: readonly OrderedLine[],
    triedLines: readonly LineAmounts[] = [],
) {
    if (
        target.what === RefundWhat.Amount &&
        target.amountCents > money.leftToRefundCents
    ) {
        throwProblem(ProblemCode.RefundTooMuch, {
            maximumCents: money.leftToRefundCents,
        });
    }
    try {
        return refundAmounts({
            lines,
            target,
            owedCents: money.owedDifferenceCents,
            paymentsNewestFirst: money.paymentsNewestFirst,
            triedLines,
        });
    } catch (error) {
        if (error instanceof RangeError) {
            return throwProblem(ProblemCode.RefundTooMuch, {
                maximumCents: money.leftToRefundCents,
            });
        }
        throw error;
    }
}

export function stillOwedOf(
    old: RefundRow,
    refunds: readonly RefundRow[],
    lines: readonly OrderedLine[],
    owedDifferenceCents: number,
): number {
    if (old.purpose === RefundPurpose.Difference) {
        return Math.min(old.amount_cents, owedDifferenceCents);
    }
    const paidBackSince = refunds
        .filter(
            ({ purpose, requested_at: at, state }) =>
                purpose === RefundPurpose.Difference &&
                state !== RefundState.Failed &&
                old.failed_at !== null &&
                new Date(at) >= new Date(old.failed_at),
        )
        .reduce((sum, { amount_cents: cents }) => sum + cents, 0);
    const leftOnLines = sharesOf(old).reduce((sum, share) => {
        const line = lines.find(
            ({ lineId, part }) =>
                lineId === share.lineId && part === share.part,
        );
        const left = line ? line.netCents - line.refunded.netCents : 0;
        return sum + Math.min(share.netCents, left);
    }, 0);
    return Math.max(
        0,
        Math.min(
            leftOnLines,
            old.amount_cents - paidBackSince - owedDifferenceCents,
        ),
    );
}

interface Retry {
    readonly old: RefundRow;
    readonly refunds: readonly RefundRow[];
}

async function readRetry(
    scope: MedusaContainer,
    { orderId, retryOf }: SendRefundInput,
): Promise<Retry | null> {
    if (retryOf === undefined) {
        return null;
    }
    const refunds = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords(
            { order_id: orderId },
            { order: { requested_at: 'ASC' } },
        );
    const old = refunds.find(({ id }) => id === retryOf);
    if (!old) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const isTried = refunds.some(
        ({ retry_of: tried, state }) =>
            tried === retryOf && state !== RefundState.Failed,
    );
    if (old.state !== RefundState.Failed || isTried) {
        await refuseOrder(scope, orderId, ProblemCode.AlreadyDone);
    }
    return { old, refunds };
}

function checkRetry(
    { old, refunds }: Retry,
    amountCents: number,
    lines: readonly OrderedLine[],
    { owedDifferenceCents }: OrderMoney,
): void {
    const maximumCents = stillOwedOf(old, refunds, lines, owedDifferenceCents);
    if (amountCents > maximumCents) {
        throwProblem(ProblemCode.RefundTooMuch, { maximumCents });
    }
}

function recordOf(
    input: RefundToSave,
    { amountCents, lines, paymentId, purpose }: RefundPart,
    money: OrderMoney,
    requestedAt: Date,
) {
    const id = generateEntityId(undefined, REFUND_ID);
    const givenAt =
        input.byHandOn === undefined
            ? null
            : momentOf(input.byHandOn, MIDDLE_OF_THE_DAY);
    const isOnline = money.paymentsNewestFirst.some(
        (payment) => payment.paymentId === paymentId && payment.isOnline,
    );
    return {
        id,
        order_id: input.orderId,
        mollie_payment_id: isOnline ? paymentId : null,
        cash_payment_id: isOnline ? null : paymentId,
        purpose,
        change_id:
            purpose === RefundPurpose.Difference
                ? (input.changeId ?? null)
                : null,
        retry_of: input.retryOf ?? null,
        amount_cents: amountCents,
        way: isOnline && givenAt === null ? RefundWay.Online : RefundWay.ByHand,
        key: refundKey(id),
        state: givenAt === null ? RefundState.Requested : RefundState.Done,
        accepted_at: givenAt,
        done_at: givenAt,
        source: input.source,
        lines,
        reason: input.reason || null,
        person: input.person?.id ?? null,
        requested_at: requestedAt,
    };
}

export function recordsOf(
    input: RefundToSave,
    parts: readonly RefundPart[],
    money: OrderMoney,
) {
    const requestedAt = new Date();
    return parts.map((part, place) => ({
        ...recordOf(input, part, money, requestedAt),
        stock_back: place === 0 ? (input.stockBack ?? null) : null,
    }));
}

async function removeRecords(
    scope: MedusaContainer,
    { before, refundIds }: SavedRecords,
): Promise<void> {
    await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .deleteRefundRecords(refundIds);
    await restoreLines(scope, before);
}

export const saveRefundRecords = createStep(
    'save-refund-records',
    async (input: RefundToSave, { container }) => {
        const [money, lines, retry] = await Promise.all([
            readOrderMoney(container, input.orderId),
            readCodedLines(container, input.orderId),
            readRetry(container, input),
        ]);
        const target = targetOf(input, money);
        if (target.what === RefundWhat.Amount && target.amountCents === 0) {
            return new StepResponse<string[], SavedRecords | null>([], null);
        }
        const { amountCents, parts } = divideRefund(
            target,
            money,
            lines,
            retry === null ? [] : sharesOf(retry.old),
        );
        if (retry !== null) {
            checkRetry(retry, amountCents, lines, money);
        }
        const records = recordsOf(input, parts, money);
        const refundIds = records.map(({ id }) => id);
        await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .createRefundRecords(records);
        try {
            const before = await saveRefundedShares(container, input.orderId);
            const saved: SavedRecords = { refundIds, before };
            return new StepResponse<string[], SavedRecords | null>(
                refundIds,
                saved,
            );
        } catch (error) {
            await removeRecords(container, { refundIds, before: [] });
            throw error;
        }
    },
    async (saved, { container }) => {
        if (saved) {
            await removeRecords(container, saved);
        }
    },
);

function isStillGoing({ state }: RefundRow): boolean {
    return state !== RefundState.Failed;
}

export const saveReturnRecord = createStep(
    'save-return-record',
    async ({ orderId, paymentId }: PaymentToReturn, { container }) => {
        const payments = container.resolve<PaymentsService>(PAYMENTS_MODULE);
        const tries = await payments.listRefundRecords(
            { mollie_payment_id: paymentId },
            { order: { requested_at: 'ASC' } },
        );
        const going = tries.find(isStillGoing);
        if (going) {
            return new StepResponse<string, string | null>(going.id, null);
        }
        const [payment] = await payments.listMolliePayments(
            { id: paymentId, order_id: orderId },
            { take: 1 },
        );
        if (!payment) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const record = await payments.createRefundRecords({
            order_id: orderId,
            mollie_payment_id: paymentId,
            purpose: RefundPurpose.Order,
            retry_of: tries.at(-1)?.id ?? null,
            amount_cents: payment.amount_cents,
            way: RefundWay.Online,
            key: returnKey(paymentId, tries.length + 1),
            source: RefundSource.System,
            requested_at: new Date(),
        });
        return new StepResponse<string, string | null>(record.id, record.id);
    },
    async (refundId, { container }) => {
        if (refundId) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .deleteRefundRecords(refundId);
        }
    },
);
