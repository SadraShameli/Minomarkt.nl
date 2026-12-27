import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import {
    centsLeftOn,
    giveBackChargeback,
    oppositeRows,
    type OrderedLine,
    shareOfLines,
} from '@minomarkt/money';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { BookChargebackInput } from '@minomarkt/shared/shapes/refund';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '~/lib/problem';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { type OrderAlert, raiseOrderAlerts } from '~/workflows/orders/alerts';
import { readOrderRecord } from '~/workflows/place/change-state';
import {
    type OrderMoney,
    readOrderMoney,
} from '~/workflows/place/read-order-money';
import {
    ledgerRowOf,
    type NewAmountRows,
    readRows,
    rowsOfSource,
    standingRows,
    type StoredRow,
    writeAmountRows,
} from '~/workflows/place/write-amount-rows';

import { readCodedLines } from './coded-lines';
import {
    correctionOf,
    NO_CORRECTION,
    type RateCorrection,
} from './correct-rate';
import {
    type ChargebackRow,
    saveRefundedSharesStep,
    sharesOfChargeback,
} from './refund-shares';

export function sharesToBook(
    chargeback: ChargebackRow,
    lines: readonly OrderedLine[],
    stored: readonly StoredRow[],
): LineAmounts[] {
    const booked = rowsOfSource(
        stored,
        AmountRowKind.Chargeback,
        chargeback.id,
    );
    if (booked.length > 0 || chargeback.reversed_on !== null) {
        return [];
    }
    if (chargeback.lines !== null) {
        return sharesOfChargeback(chargeback);
    }
    const inLedger = standingRows(stored).reduce(
        (sum, row) => sum + row.net_cents,
        0,
    );
    const amountCents = Math.max(
        0,
        Math.min(chargeback.amount_cents, centsLeftOn(lines), inLedger),
    );
    return shareOfLines(lines, amountCents).map((share) => ({
        ...share,
        pieces: 0,
    }));
}

export function rowsOfChargeback(
    chargeback: ChargebackRow,
    orderId: string,
    shares: readonly LineAmounts[],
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
    return {
        ...booking,
        kind: AmountRowKind.Chargeback,
        rows: oppositeRows(shares),
        bookedOn: chargeback.charged_back_on,
    };
}

export function correctionOfReversal(
    before: ChargebackRow,
    returnedOn: Day | null,
    orderId: string,
    lines: readonly OrderedLine[],
    stored: readonly StoredRow[],
): RateCorrection {
    const isBooked =
        rowsOfSource(stored, AmountRowKind.Chargeback, before.id).length > 0;
    if (before.reversed_on !== null || returnedOn === null || !isBooked) {
        return NO_CORRECTION;
    }
    const after = giveBackChargeback({
        lines,
        shares: sharesOfChargeback(before),
    });
    return after.reversedRows.length === 0
        ? NO_CORRECTION
        : correctionOf(
              after,
              { orderId, sourceId: before.id, bookedOn: returnedOn },
              stored,
          );
}

export function leftAfterReversal(
    { paymentsNewestFirst }: Pick<OrderMoney, 'paymentsNewestFirst'>,
    {
        amount_cents,
        mollie_payment_id,
        reversed_on,
    }: Pick<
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
        readOrderRecord(scope, orderId),
        readCodedLines(scope, orderId),
        readRows(scope, orderId),
        readOrderMoney(scope, orderId),
    ]);
    const isOfSale = payment.outcome === PaymentOutcome.Booked;
    const shares = isOfSale ? sharesToBook(chargeback, lines, booked) : [];
    const rows = rowsOfChargeback(chargeback, orderId, shares, booked);
    const { reversed_on: returnedOn } = chargeback;
    const correction = isOfSale
        ? correctionOfReversal(stored, returnedOn, orderId, lines, booked)
        : NO_CORRECTION;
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
        correctedVat: correction.correctedVat,
        rows: isOfSale ? [rows, ...correction.rows] : [],
        shares,
    };
}

const planChargebackBooking = createStep(
    'plan-chargeback-booking',
    async (input: BookChargebackInput, { container }) =>
        new StepResponse(await planBooking(container, input)),
);

const saveShares = createStep(
    'save-shares-of-chargeback',
    async (
        {
            chargebackId,
            shares,
        }: { chargebackId: string; shares: readonly LineAmounts[] },
        { container },
    ) => {
        if (shares.length === 0) {
            return new StepResponse<null, string | null>(null, null);
        }
        await container
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .updateChargebacks({ id: chargebackId, lines: shares });
        return new StepResponse<null, string | null>(null, chargebackId);
    },
    async (chargebackId, { container }) => {
        if (chargebackId) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .updateChargebacks({ id: chargebackId, lines: null });
        }
    },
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
        saveShares({
            chargebackId: input.chargebackId,
            shares: planned.shares,
        });
        writeAmountRows(planned.rows);
        when(
            'reversal-changes-vat',
            { planned },
            (given) => given.planned.correctedVat.length > 0,
        ).then(() => {
            saveRefundedSharesStep({
                orderId: planned.orderId,
                correctedVat: planned.correctedVat,
            });
        });
        saveReversal(input);
        return new WorkflowResponse(planned.orderId);
    },
);
