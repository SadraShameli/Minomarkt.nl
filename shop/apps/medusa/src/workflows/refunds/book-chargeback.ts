import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import {
    oppositeRows,
    type OrderedLine,
    refundAmounts,
} from '@minomarkt/money';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RateAmounts } from '@minomarkt/shared/shapes/amounts';
import {
    type BookChargebackInput,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { Chargeback } from '../../modules/payments/models/chargeback.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { SubjectType } from '../messages/person-message.ts';
import { type OrderAlert, raiseOrderAlerts } from '../orders/alerts.ts';
import {
    type OrderMoney,
    readOrderMoney,
} from '../place/read-order-money.ts';
import { readLines } from '../place/save-line-amounts.ts';
import {
    ledgerRowOf,
    type NewAmountRows,
    readRows,
    rowsOfSource,
    standingRows,
    type StoredRow,
    writeAmountRows,
} from '../place/write-amount-rows.ts';

type ChargebackRow = InferTypeOf<typeof Chargeback>;

function shareOfOrder(
    lines: readonly OrderedLine[],
    amountCents: number,
): RateAmounts[] {
    return refundAmounts({
        lines,
        target: { what: RefundWhat.Amount, amountCents },
        owedCents: 0,
        paymentsNewestFirst: [
            { paymentId: AmountRowKind.Chargeback, leftCents: amountCents },
        ],
        points: { earned: 0, spent: 0 },
    }).parts.flatMap(({ rows }) => rows);
}

export function rowsOfChargeback(
    chargeback: ChargebackRow,
    orderId: string,
    lines: readonly OrderedLine[],
    stored: readonly StoredRow[],
): NewAmountRows {
    const booked = rowsOfSource(
        stored,
        AmountRowKind.Chargeback,
        chargeback.id,
    );
    const booking = { orderId, sourceId: chargeback.id, paidAfterHold: false };
    if (chargeback.reversed_on !== null && booked.length > 0) {
        return {
            ...booking,
            kind: AmountRowKind.ChargebackReversed,
            rows: oppositeRows(booked.map(ledgerRowOf)),
            bookedOn: chargeback.reversed_on,
        };
    }
    const leftOnLines = lines.reduce(
        (sum, { netCents, refunded }) => sum + netCents - refunded.netCents,
        0,
    );
    const inLedger = standingRows(stored).reduce(
        (sum, row) => sum + row.net_cents,
        0,
    );
    const isNeeded = booked.length === 0 && chargeback.reversed_on === null;
    const amountCents = isNeeded
        ? Math.max(
              0,
              Math.min(chargeback.amount_cents, leftOnLines, inLedger),
          )
        : 0;
    return {
        ...booking,
        kind: AmountRowKind.Chargeback,
        rows: amountCents === 0 ? [] : shareOfOrder(lines, amountCents),
        bookedOn: chargeback.charged_back_on,
    };
}

export function leftAfterReversal(
    { paymentsNewestFirst }: Pick<OrderMoney, 'paymentsNewestFirst'>,
    { amount_cents, mollie_payment_id, reversed_on }: Pick<
        ChargebackRow,
        'amount_cents' | 'mollie_payment_id' | 'reversed_on'
    >,
): number {
    const payment = paymentsNewestFirst.find(
        ({ paymentId }) => paymentId === mollie_payment_id,
    );
    if (!payment) {
        return 0;
    }
    const { chargedBackCents, onTheWayCents, paidCents, refundedCents } =
        payment;
    const stillBackCents =
        chargedBackCents - (reversed_on === null ? amount_cents : 0);
    return Math.max(
        0,
        paidCents - refundedCents - onTheWayCents - stillBackCents,
    );
}

async function planBooking(
    scope: MedusaContainer,
    { chargebackId, reversedOn }: BookChargebackInput,
) {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [stored] = await payments.listChargebacks(
        { id: chargebackId },
        { take: 1 },
    );
    const chargeback = stored && {
        ...stored,
        reversed_on: reversedOn ?? stored.reversed_on,
    };
    const [payment] = chargeback
        ? await payments.listMolliePayments(
              { id: chargeback.mollie_payment_id },
              { take: 1 },
          )
        : [];
    if (!stored || !chargeback || !payment) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const orderId = payment.order_id;
    const [record, lines, booked, money] = await Promise.all([
        readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId),
        readLines(scope, orderId),
        readRows(scope, orderId),
        readOrderMoney(scope, orderId),
    ]);
    const rows = rowsOfChargeback(chargeback, orderId, lines, booked);
    const { reversed_on: returnedOn } = chargeback;
    const leftCents = leftAfterReversal(money, stored);
    const mustGoBack =
        returnedOn !== null &&
        record.state === OrderState.Cancelled &&
        leftCents > 0;
    const alert: OrderAlert = {
        kind: AlertKind.Chargeback,
        subject: {
            type: SubjectType.Order,
            id: orderId,
            event:
                returnedOn === null
                    ? chargeback.id
                    : `${chargeback.id}:returned`,
        },
        values: {
            alert: AlertKind.Chargeback,
            orderId,
            number: String(record.visible_number),
            amountCents: mustGoBack ? leftCents : chargeback.amount_cents,
            day: returnedOn ?? chargeback.charged_back_on,
            mustGoBack,
        },
    };
    return {
        orderId,
        alerts: returnedOn === null || mustGoBack ? [alert] : [],
        rows:
            payment.outcome === PaymentOutcome.Booked
                ? rows
                : { ...rows, rows: [] },
    };
}

const planChargebackBooking = createStep(
    'plan-chargeback-booking',
    async (input: BookChargebackInput, { container }) =>
        new StepResponse(await planBooking(container, input)),
);

const saveReversal = createStep(
    'save-reversal-of-chargeback',
    async (
        { chargebackId, reversedOn }: BookChargebackInput,
        { container },
    ) => {
        if (reversedOn === null) {
            return new StepResponse<null, string | null>(null, null);
        }
        await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateChargebacks({ id: chargebackId, reversed_on: reversedOn });
        return new StepResponse<null, string | null>(null, chargebackId);
    },
    async (chargebackId, { container }) => {
        if (chargebackId) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .updateChargebacks({ id: chargebackId, reversed_on: null });
        }
    },
);

export const bookChargeback = createWorkflow(
    'book-chargeback',
    (input: WorkflowData<BookChargebackInput>) => {
        const planned = planChargebackBooking(input);
        raiseOrderAlerts(planned.alerts);
        emitEventStep({
            eventName: ShopEvent.OrderChanged,
            data: { orderId: planned.orderId },
        });
        writeAmountRows([planned.rows]);
        saveReversal(input);
        return new WorkflowResponse(planned.orderId);
    },
);
