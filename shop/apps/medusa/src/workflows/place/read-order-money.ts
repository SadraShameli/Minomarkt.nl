import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';

import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { CashPayment } from '../../modules/payments/models/cash-payment.ts';
import type { Chargeback } from '../../modules/payments/models/chargeback.ts';
import type { MolliePayment } from '../../modules/payments/models/mollie-payment.ts';
import type { RefundRecord } from '../../modules/payments/models/refund-record.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { readLines } from './save-line-amounts.ts';
import {
    readRows,
    standingRows,
    type StoredRow,
} from './write-amount-rows.ts';

type MollieRow = Pick<
    InferTypeOf<typeof MolliePayment>,
    'amount_cents' | 'id' | 'made_at' | 'outcome' | 'paid_at'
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
    readonly onTheWayCents: number;
    readonly leftToRefundCents: number;
    readonly openCents: number;
    readonly owedDifferenceCents: number;
    readonly paymentsNewestFirst: readonly PaymentMoney[];
}

const BACK_STATES: readonly RefundState[] = [
    RefundState.AtMollie,
    RefundState.Done,
];

const ON_THE_WAY_STATES: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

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
    const refundedCents = refunded(BACK_STATES);
    const onTheWayCents = refunded(ON_THE_WAY_STATES);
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
        .map(({ source_id: sourceId }) => sourceId.split(':')[0] ?? sourceId);
}

function owedByLedger({
    ledgerCents,
    state,
    totalCents,
}: MoneyFacts): number {
    if (ledgerCents !== null) {
        return ledgerCents;
    }
    return state === OrderState.Cancelled ? 0 : totalCents;
}

export function addUpMoney(facts: MoneyFacts): OrderMoney {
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
    const payments = [...online, ...cash].toSorted(
        (first, second) =>
            (second.paidAt?.getTime() ?? 0) - (first.paidAt?.getTime() ?? 0),
    );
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
                ON_THE_WAY_STATES.includes(state) &&
                facts.bookedRefundIds.includes(id),
        ),
        (row) => row.amount_cents,
    );
    const openCents =
        owedByLedger(facts) - paidCents + backCents + bookedOnTheWay;
    const differenceOnTheWay = sumOf(
        facts.refunds.filter(
            ({ purpose, state }) =>
                purpose === RefundPurpose.Difference &&
                ON_THE_WAY_STATES.includes(state),
        ),
        (row) => row.amount_cents,
    );
    return {
        paidCents,
        refundedCents,
        chargedBackCents,
        backCents,
        onTheWayCents: sumOf(payments, (payment) => payment.onTheWayCents),
        leftToRefundCents: sumOf(payments, (payment) => payment.leftCents),
        openCents,
        owedDifferenceCents: Math.max(0, -openCents - differenceOnTheWay),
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
        readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId),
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
