import type { MedusaContainer } from '@medusajs/framework/types';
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
import { oppositeRows } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { BookRefundInput } from '@minomarkt/shared/shapes/refund';
import {
    AmountRowKind,
    PaymentOutcome,
    RefundState,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import {
    type OrderPointsInput,
    settleOrderPoints,
} from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import {
    ledgerRowOf,
    type NewAmountRows,
    readRows,
    rowsOfSource,
    type StoredRow,
    writeAmountRows,
} from '../place/write-amount-rows.ts';
import {
    type RefundRow,
    saveRefundedSharesStep,
    sharesOf,
} from './refund-shares.ts';

interface PlannedBooking {
    readonly orderId: string;
    readonly rows: NewAmountRows;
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
    const [refund] = await payments.listRefundRecords(
        { id: refundId },
        { take: 1 },
    );
    if (!refund) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const orderId = refund.order_id;
    const rows = rowsOfRefund(
        refund,
        await isOfSale(payments, refund),
        await readRows(scope, orderId),
    );
    if (rows.rows.length === 0) {
        return { orderId, rows, points: null };
    }
    const before = await readOrderPoints(scope, orderId, PointsCause.Refunded);
    const bookedCents = rows.rows.reduce(
        (sum, { netCents }) => sum + netCents,
        0,
    );
    return {
        orderId,
        rows,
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
        saveRefundedSharesStep(planned.orderId);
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
        return new WorkflowResponse(planned.orderId);
    },
);
