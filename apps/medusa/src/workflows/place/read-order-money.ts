import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    type PayState,
    RefundPurpose,
    type RefundState,
} from '@minomarkt/shared/values/order';
import {
    OPEN_REFUNDS,
    payState,
    REFUNDS_GONE_BACK,
} from '@minomarkt/shared/values/order-steps';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { CashPayment } from '~/modules/payments/models/cash-payment';
import type { Chargeback } from '~/modules/payments/models/chargeback';
import type { MolliePayment } from '~/modules/payments/models/mollie-payment';
import type { RefundRecord } from '~/modules/payments/models/refund-record';
import type { PaymentsService } from '~/modules/payments/service';

import { readOrderRecord } from './change-state';
import { readLines } from './save-line-amounts';
import { readRows, standingRows, type StoredRow } from './write-amount-rows';

type MollieRow = Pick<
    InferTypeOf<typeof MolliePayment>,
    'amount_cents' | 'attempt' | 'id' | 'made_at' | 'outcome' | 'paid_at'
>;
type CashRow = Pick<
    InferTypeOf<typeof CashPayment>,
    'amount_cents' | 'id' | 'received_at' | 'taken_back_at'
>;
type RefundRow = Pick<
    InferTypeOf<typeof RefundRecord>,
    | 'amount_cents'
    | 'cash_payment_id'
    | 'id'
    | 'mollie_payment_id'
    | 'purpose'
    | 'state'
>;
type ChargebackRow = Pick<
    InferTypeOf<typeof Chargeback>,
    'amount_cents' | 'mollie_payment_id' | 'reversed_on'
>;

export interface MoneyFacts {
    readonly state: OrderState;
    readonly totalCents: number;
    readonly ledgerCents: number | null;
    readonly online: readonly MollieRow[];
    readonly cash: readonly CashRow[];
    readonly refunds: readonly RefundRow[];
    readonly bookedRefundIds: readonly string[];
    readonly chargebacks: readonly ChargebackRow[];
}

export interface PaymentMoney {
    readonly paymentId: string;
    readonly isOnline: boolean;
    readonly paidAt: Date | null;
    readonly paidCents: number;
    readonly refundedCents: number;
    readonly chargedBackCents: number;
    readonly onTheWayCents: number;
    readonly leftCents: number;
}

export interface OrderMoney {
    readonly paidCents: number;
    readonly refundedCents: number;
    readonly chargedBackCents: number;
    readonly backCents: number;
    readonly differenceBackCents: number;
    readonly differenceOnTheWayCents: number;
    readonly onTheWayCents: number;
    readonly leftToRefundCents: number;
    readonly openCents: number;
    readonly owedCents: number;
    readonly owedDifferenceCents: number;
    readonly payState: PayState;
    readonly paymentsNewestFirst: readonly PaymentMoney[];
}

function sumOf<Row>(
    rows: readonly Row[],
    centsOf: (row: Row) => number,
): number {
    return rows.reduce((total, row) => total + centsOf(row), 0);
}

function moneyOfPayment(
    payment: Pick<
        PaymentMoney,
        'isOnline' | 'paidAt' | 'paidCents' | 'paymentId'
    >,
    refunds: readonly RefundRow[],
    chargebacks: readonly ChargebackRow[],
): PaymentMoney {
    const refunded = (states: readonly RefundState[]): number =>
        sumOf(
            refunds.filter(({ state }) => states.includes(state)),
            (row) => row.amount_cents,
        );
    const refundedCents = refunded(REFUNDS_GONE_BACK);
    const onTheWayCents = refunded(OPEN_REFUNDS);
    const chargedBackCents = sumOf(
        chargebacks.filter((row) => row.reversed_on === null),
        (row) => row.amount_cents,
    );
    return {
        ...payment,
        refundedCents,
        chargedBackCents,
        onTheWayCents,
        leftCents: Math.max(
            0,
            payment.paidCents -
                refundedCents -
                chargedBackCents -
                onTheWayCents,
        ),
    };
}

export function idsOfBookedRefunds(
    standing: readonly Pick<StoredRow, 'kind' | 'source_id'>[],
): string[] {
    return standing
        .filter(({ kind }) => kind === AmountRowKind.Refund)
        .map(
            ({ source_id: sourceId }) => sourceId.split(':', 1)[0] ?? sourceId,
        );
}

function owedByLedger({ ledgerCents, state, totalCents }: MoneyFacts): number {
    if (ledgerCents !== null) {
        return ledgerCents;
    }
    return state === OrderState.Cancelled ? 0 : totalCents;
}

export function owedDifference({
    differenceOnTheWayCents,
    openCents,
}: Pick<OrderMoney, 'differenceOnTheWayCents' | 'openCents'>): number {
    return Math.max(0, -openCents - differenceOnTheWayCents);
}

export function moneyPerPayment(
    facts: Pick<MoneyFacts, 'cash' | 'chargebacks' | 'online' | 'refunds'>,
): PaymentMoney[] {
    const online = facts.online
        .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
        .map((row) =>
            moneyOfPayment(
                {
                    paymentId: row.id,
                    isOnline: true,
                    paidAt: row.paid_at ?? row.made_at,
                    paidCents: row.amount_cents,
                },
                facts.refunds.filter(
                    (refund) => refund.mollie_payment_id === row.id,
                ),
                facts.chargebacks.filter(
                    (chargeback) => chargeback.mollie_payment_id === row.id,
                ),
            ),
        );
    const cash = facts.cash
        .filter((row) => row.taken_back_at === null)
        .map((row) =>
            moneyOfPayment(
                {
                    paymentId: row.id,
                    isOnline: false,
                    paidAt: row.received_at,
                    paidCents: row.amount_cents,
                },
                facts.refunds.filter(
                    (refund) => refund.cash_payment_id === row.id,
                ),
                [],
            ),
        );
    const attempts = new Map(
        facts.online.map(({ id, attempt }) => [id, attempt]),
    );
    return [...online, ...cash].toSorted(
        (first, second) =>
            (second.paidAt?.getTime() ?? 0) - (first.paidAt?.getTime() ?? 0) ||
            (attempts.get(second.paymentId) ?? 0) -
                (attempts.get(first.paymentId) ?? 0) ||
            second.paymentId.localeCompare(first.paymentId),
    );
}

export function addUpMoney(facts: MoneyFacts): OrderMoney {
    const payments = moneyPerPayment(facts);
    const paidCents = sumOf(payments, (payment) => payment.paidCents);
    const refundedCents = sumOf(payments, (payment) => payment.refundedCents);
    const chargedBackCents = sumOf(
        payments,
        (payment) => payment.chargedBackCents,
    );
    const backCents = refundedCents + chargedBackCents;
    const bookedOnTheWay = sumOf(
        facts.refunds.filter(
            ({ id, state }) =>
                OPEN_REFUNDS.includes(state) &&
                facts.bookedRefundIds.includes(id),
        ),
        (row) => row.amount_cents,
    );
    const openCents =
        owedByLedger(facts) - paidCents + backCents + bookedOnTheWay;
    const differences = facts.refunds.filter(
        ({ purpose }) => purpose === RefundPurpose.Difference,
    );
    const differenceOnTheWayCents = sumOf(
        differences.filter(({ state }) => OPEN_REFUNDS.includes(state)),
        (row) => row.amount_cents,
    );
    const paymentIds = new Set(payments.map(({ paymentId }) => paymentId));
    const differenceBackCents = sumOf(
        differences.filter(
            ({ cash_payment_id: cashId, mollie_payment_id: onlineId, state }) =>
                REFUNDS_GONE_BACK.includes(state) &&
                paymentIds.has(onlineId ?? cashId ?? ''),
        ),
        (row) => row.amount_cents,
    );
    const leftToRefundCents = sumOf(payments, (payment) => payment.leftCents);
    const owedDifferenceCents = owedDifference({
        differenceOnTheWayCents,
        openCents,
    });
    const isCancelledAndGivenBack =
        facts.state === OrderState.Cancelled &&
        facts.chargebacks.some((row) => row.reversed_on !== null);
    return {
        paidCents,
        refundedCents,
        chargedBackCents,
        backCents,
        differenceBackCents,
        differenceOnTheWayCents,
        onTheWayCents: sumOf(payments, (payment) => payment.onTheWayCents),
        leftToRefundCents,
        openCents,
        owedCents: isCancelledAndGivenBack
            ? leftToRefundCents
            : owedDifferenceCents,
        owedDifferenceCents,
        payState: payState(
            paidCents - differenceBackCents,
            refundedCents - differenceBackCents,
            chargedBackCents,
        ),
        paymentsNewestFirst: payments,
    };
}

export async function readOrderMoney(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderMoney> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const ofOrder = { order_id: orderId };
    const [record, lines, rows, online, cash, refunds] = await Promise.all([
        readOrderRecord(scope, orderId),
        readLines(scope, orderId),
        readRows(scope, orderId),
        payments.listMolliePayments(ofOrder),
        payments.listCashPayments(ofOrder),
        payments.listRefundRecords(ofOrder),
    ]);
    const chargebacks = await payments.listChargebacks({
        mollie_payment_id: online.map(({ id }) => id),
    });
    const standing = standingRows(rows);
    return addUpMoney({
        state: record.state,
        totalCents: sumOf(lines, ({ netCents }) => netCents),
        ledgerCents:
            standing.length === 0
                ? null
                : sumOf(standing, (row) => row.net_cents),
        online,
        cash,
        refunds,
        bookedRefundIds: idsOfBookedRefunds(standing),
        chargebacks,
    });
}
