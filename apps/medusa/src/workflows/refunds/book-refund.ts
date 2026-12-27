import type {
    MedusaContainer,
    WorkflowTransaction,
} from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { giveBackRefund, oppositeRows } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { BookRefundInput } from '@minomarkt/shared/shapes/refund';
import {
    AmountRowKind,
    PaymentOutcome,
    RefundState,
} from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { PointsCause } from '~/modules/points/service';
import { settleCouponUse } from '~/workflows/customers/settle-coupon-use';
import {
    type OrderPointsInput,
    settleOrderPoints,
} from '~/workflows/orders/order-points';
import { readOrderPoints } from '~/workflows/orders/read-order-points';
import {
    type LineRow,
    orderedLineOf,
} from '~/workflows/place/save-line-amounts';
import {
    ledgerRowOf,
    type NewAmountRows,
    readRows,
    rowsOfSource,
    standingRows,
    type StoredRow,
    writeAmountRows,
} from '~/workflows/place/write-amount-rows';

import { withChargedBack } from './coded-lines';
import {
    areSharesRight,
    type CorrectedVat,
    readRefundRecord,
    readSharesAtBank,
    refundedColumns,
    type RefundRow,
    saveRefundedSharesStep,
    sharesOf,
} from './refund-shares';

interface PlannedBooking {
    readonly orderId: string;
    readonly rows: readonly NewAmountRows[];
    readonly correctedVat: readonly CorrectedVat[];
    readonly points: OrderPointsInput | null;
}

export function rowsOfRefund(
    refund: RefundRow,
    belongsToSale: boolean,
    stored: readonly StoredRow[],
): NewAmountRows {
    const hasFailed = refund.state === RefundState.Failed;
    const kind = hasFailed ? AmountRowKind.RefundFailed : AmountRowKind.Refund;
    const written = rowsOfSource(stored, AmountRowKind.Refund, refund.id);
    const isBooked = rowsOfSource(stored, kind, refund.id).length > 0;
    const wanted = hasFailed ? written.map(ledgerRowOf) : sharesOf(refund);
    const day = hasFailed ? refund.failed_at : refund.accepted_at;
    return {
        orderId: refund.order_id,
        kind,
        sourceId: refund.id,
        rows: isBooked || !belongsToSale ? [] : oppositeRows(wanted),
        bookedOn: day === null ? null : dayOf(day),
        paidAfterHold: false,
    };
}

function correctionOfFailure(
    refund: RefundRow,
    lines: readonly LineRow[],
    refunds: readonly RefundRow[],
    stored: readonly StoredRow[],
    atBank: readonly LineAmounts[],
): Pick<PlannedBooking, 'correctedVat' | 'rows'> {
    if (refund.state !== RefundState.Failed || areSharesRight(lines, refunds)) {
        return { correctedVat: [], rows: [] };
    }
    const whileItCounted = [
        ...refunds.filter(({ id }) => id !== refund.id),
        { ...refund, state: RefundState.Requested },
    ];
    const after = giveBackRefund({
        lines: withChargedBack(
            lines.map((line) =>
                orderedLineOf({
                    ...line,
                    ...refundedColumns(line, whileItCounted),
                }),
            ),
            atBank,
        ),
        refundLines: sharesOf(refund),
    });
    const isInLedger = standingRows(stored).length > 0;
    const booking = {
        orderId: refund.order_id,
        sourceId: refund.id,
        bookedOn: refund.failed_at === null ? null : dayOf(refund.failed_at),
        paidAfterHold: false,
    };
    return {
        correctedVat: after.lines.map(({ lineId, part, vatCents }) => ({
            lineId,
            part,
            vatCents,
        })),
        rows: isInLedger
            ? [
                  {
                      ...booking,
                      kind: AmountRowKind.Reversed,
                      rows: after.reversedRows,
                  },
                  {
                      ...booking,
                      kind: AmountRowKind.Sale,
                      rows: after.saleRows,
                  },
              ]
            : [],
    };
}

async function isOfSale(
    payments: PaymentsService,
    refund: RefundRow,
): Promise<boolean> {
    if (refund.mollie_payment_id === null) {
        return true;
    }
    const [payment] = await payments.listMolliePayments(
        { id: refund.mollie_payment_id },
        { take: 1 },
    );
    return payment?.outcome === PaymentOutcome.Booked;
}

async function planBooking(
    scope: MedusaContainer,
    refundId: string,
): Promise<PlannedBooking> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const refund = await readRefundRecord(scope, refundId);
    const orderId = refund.order_id;
    const [belongsToSale, stored, lines, refunds, atBank] = await Promise.all([
        isOfSale(payments, refund),
        readRows(scope, orderId),
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderLineAmounts({ order_id: orderId }),
        payments.listRefundRecords({ order_id: orderId }),
        readSharesAtBank(scope, orderId),
    ]);
    const booked = rowsOfRefund(refund, belongsToSale, stored);
    const correction = correctionOfFailure(
        refund,
        lines,
        refunds,
        stored,
        atBank,
    );
    const planned = {
        orderId,
        correctedVat: correction.correctedVat,
        rows: [booked, ...correction.rows],
    };
    if (booked.rows.length === 0) {
        return { ...planned, points: null };
    }
    const before = await readOrderPoints(scope, orderId, PointsCause.Refunded);
    const bookedCents = booked.rows.reduce(
        (sum, { netCents }) => sum + netCents,
        0,
    );
    return {
        ...planned,
        points: {
            ...before,
            refundedCents: before.refundedCents - bookedCents,
        },
    };
}

const planRefundBooking = createStep(
    'plan-refund-booking',
    async ({ refundId }: BookRefundInput, { container }) =>
        new StepResponse(await planBooking(container, refundId)),
);

export const bookRefund = createWorkflow(
    'book-refund',
    (input: WorkflowData<BookRefundInput>) => {
        const planned = planRefundBooking(input);
        settleCouponUse({
            orderId: planned.orderId,
            refundId: input.refundId,
        });
        when(
            'refund-changes-points',
            { planned },
            (given) => given.planned.points !== null,
        ).then(() => {
            settleOrderPoints(
                transform({ planned }, ({ planned: { points } }) => {
                    if (points === null) {
                        throw new Error('This refund changes no points.');
                    }
                    return points;
                }),
            );
        });
        emitEventStep({
            eventName: ShopEvent.RefundChanged,
            data: { orderId: planned.orderId, refundId: input.refundId },
        });
        writeAmountRows(planned.rows);
        saveRefundedSharesStep({
            orderId: planned.orderId,
            correctedVat: planned.correctedVat,
        });
        return new WorkflowResponse(planned.orderId);
    },
);

export async function takeBookingsBack(
    scope: MedusaContainer,
    booked: readonly WorkflowTransaction[],
): Promise<void> {
    for (const transaction of booked.toReversed()) {
        await bookRefund(scope).cancel({ transaction });
    }
}
