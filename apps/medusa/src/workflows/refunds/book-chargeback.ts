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
    lineAmountsOf,
    oppositeRows,
    type OrderedLine,
    shareOfLines,
    takeOffReturned,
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
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { PointsCause } from '~/modules/points/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { type OrderAlert, raiseOrderAlerts } from '~/workflows/orders/alerts';
import { settlePointsOf } from '~/workflows/orders/read-order-points';
import { columnsOf, savedColumns } from '~/workflows/orders/save-changed-lines';
import { readOrderRecord } from '~/workflows/place/change-state';
import {
    type OrderMoney,
    owedDifference,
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

import { readCodedLines, readPiecePrices } from './coded-lines';
import { correctionOf } from './correct-rate';
import { type ChargebackRow, sharesOfChargeback } from './refund-shares';

const NOTHING_CHANGED: BookedReturn = { lines: [], rows: [] };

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

interface ReturnToBook {
    readonly bookedOn: Day;
    readonly isCancelled: boolean;
    readonly orderId: string;
    readonly pieceCents: ReadonlyMap<string, number>;
}

export interface BookedReturn {
    readonly lines: readonly LineAmounts[];
    readonly rows: readonly NewAmountRows[];
}

export function bookReturn(
    chargeback: ChargebackRow,
    { bookedOn, isCancelled, orderId, pieceCents }: ReturnToBook,
    lines: readonly OrderedLine[],
    stored: readonly StoredRow[],
): BookedReturn {
    const shares = sharesOfChargeback(chargeback);
    const booking = { bookedOn, orderId, sourceId: chargeback.id };
    const back = giveBackChargeback({ lines, shares });
    const kept = isCancelled
        ? { lines: back.lines, rows: [] }
        : takeOffReturned({ lines: back.lines, pieceCents, shares });
    const isMoved = back.reversedRows.length > 0;
    return isMoved || kept.rows.length > 0
        ? {
              lines: kept.lines.map(lineAmountsOf),
              rows: [
                  ...(isMoved ? correctionOf(back, booking, stored).rows : []),
                  ...(kept.rows.length > 0
                      ? [
                            {
                                ...booking,
                                kind: AmountRowKind.Change,
                                paidAfterHold: false,
                                rows: kept.rows,
                            },
                        ]
                      : []),
              ],
          }
        : NOTHING_CHANGED;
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

export function owedAfterReturn(
    money: Pick<OrderMoney, 'differenceOnTheWayCents' | 'openCents'>,
    { amount_cents: amountCents }: Pick<ChargebackRow, 'amount_cents'>,
    booked: readonly Pick<NewAmountRows, 'rows'>[],
): number {
    const bookedCents = booked
        .flatMap(({ rows }) => rows)
        .reduce((sum, { netCents }) => sum + netCents, 0);
    return owedDifference({
        differenceOnTheWayCents: money.differenceOnTheWayCents,
        openCents: money.openCents + bookedCents - amountCents,
    });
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
    const isCancelled = record.state === OrderState.Cancelled;
    const wasBooked =
        rowsOfSource(booked, AmountRowKind.Chargeback, stored.id).length > 0;
    const returned =
        returnedOn !== null &&
        stored.reversed_on === null &&
        isOfSale &&
        wasBooked
            ? bookReturn(
                  stored,
                  {
                      bookedOn: returnedOn,
                      isCancelled,
                      orderId,
                      pieceCents: await readPiecePrices(scope, orderId),
                  },
                  lines,
                  booked,
              )
            : NOTHING_CHANGED;
    const newRows = isOfSale ? [rows, ...returned.rows] : [];
    const leftCents = leftAfterReversal(money, stored);
    const owedCents = isCancelled
        ? leftCents
        : Math.min(leftCents, owedAfterReturn(money, stored, newRows));
    const mustGoBack =
        returnedOn !== null &&
        owedCents > 0 &&
        (isCancelled ||
            returned.rows.some(({ kind }) => kind === AmountRowKind.Change));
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
            amountCents: mustGoBack ? owedCents : chargeback.amount_cents,
            day: returnedOn ?? chargeback.charged_back_on,
            mustGoBack,
            isCancelled,
        },
    };
    return {
        orderId,
        alerts: returnedOn === null || mustGoBack ? [alert] : [],
        lines: returned.lines,
        rows: newRows,
        shares,
    };
}

const saveReturnedLines = createStep(
    'save-lines-of-returned-money',
    async (
        {
            lines,
            orderId,
        }: { lines: readonly LineAmounts[]; orderId: string },
        { container },
    ) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const rows = await orders.listOrderLineAmounts({ order_id: orderId });
        const changes = rows.flatMap((row) => {
            const line = lines.find(
                ({ lineId, part }) =>
                    lineId === row.line_item_id && part === row.part,
            );
            return line === undefined
                ? []
                : [{ id: row.id, ...columnsOf(line) }];
        });
        await orders.updateOrderLineAmounts(changes);
        return new StepResponse(orderId, rows.map(savedColumns));
    },
    async (before, { container }) => {
        await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .updateOrderLineAmounts([...(before ?? [])]);
    },
);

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
            'returned-money-changes-the-order',
            { planned },
            (given) => given.planned.lines.length > 0,
        ).then(() => {
            saveReturnedLines({
                lines: planned.lines,
                orderId: planned.orderId,
            });
            settlePointsOf({
                cause: PointsCause.OrderChanged,
                orderId: planned.orderId,
            });
        });
        saveReversal(input);
        return new WorkflowResponse(planned.orderId);
    },
);
