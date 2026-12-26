import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    type PayMethod,
    type PayState,
    RefundPurpose,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { payState } from '@minomarkt/shared/values/order-steps';

import { LEDGER_MODULE } from '../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../modules/ledger/service.ts';
import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { CashPayment } from '../../../modules/payments/models/cash-payment.ts';
import type { Chargeback } from '../../../modules/payments/models/chargeback.ts';
import type { MolliePayment } from '../../../modules/payments/models/mollie-payment.ts';
import type { RefundRecord } from '../../../modules/payments/models/refund-record.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import {
    addUpMoney,
    idsOfBookedRefunds,
    type MoneyFacts,
    type OrderMoney,
} from '../../place/read-order-money.ts';
import type { LineRow } from '../../place/save-line-amounts.ts';
import {
    standingRows,
    type StoredRow,
} from '../../place/write-amount-rows.ts';

export type OnlinePayment = InferTypeOf<typeof MolliePayment>;
export type CashRow = InferTypeOf<typeof CashPayment>;
export type RefundRow = InferTypeOf<typeof RefundRecord>;
export type ChargebackRow = InferTypeOf<typeof Chargeback>;

export interface PaymentRows {
    readonly cash: readonly CashRow[];
    readonly chargebacks: readonly ChargebackRow[];
    readonly online: readonly OnlinePayment[];
    readonly refunds: readonly RefundRow[];
}

export interface MoneyRows extends PaymentRows {
    readonly ledger: readonly StoredRow[];
    readonly lines: readonly LineRow[];
}

export interface MoneyForStaff extends OrderMoney {
    readonly payState: PayState;
    readonly toCollectCents: number;
}

const COLLECTED_AT_PICKUP: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

function differenceBack(facts: MoneyFacts): number {
    return addUpMoney({
        ...facts,
        refunds: facts.refunds.filter(
            ({ purpose }) => purpose === RefundPurpose.Difference,
        ),
    }).refundedCents;
}

function netOf(rows: readonly { readonly net_cents: number }[]): number {
    return rows.reduce((total, { net_cents }) => total + net_cents, 0);
}

export function payStateOf(rows: PaymentRows): PayState {
    const facts = {
        ...rows,
        state: OrderState.Received,
        totalCents: 0,
        ledgerCents: null,
        bookedRefundIds: [],
    };
    const money = addUpMoney(facts);
    const differenceCents = differenceBack(facts);
    return payState(
        money.paidCents - differenceCents,
        money.refundedCents - differenceCents,
        money.chargedBackCents,
    );
}

export function methodOf(
    record: Pick<OrderRow, 'way_to_pay'>,
    { online }: Pick<MoneyRows, 'online'>,
): PayMethod | null {
    const booked = online.findLast(
        ({ outcome }) => outcome === PaymentOutcome.Booked,
    );
    const lastAttempt =
        record.way_to_pay === WayToPay.Online ? online.at(-1) : undefined;
    return (booked ?? lastAttempt)?.method ?? null;
}

export function moneyForStaff(
    state: OrderState,
    rows: MoneyRows,
): MoneyForStaff {
    const { ledger, lines } = rows;
    const standing = standingRows(ledger);
    const facts: MoneyFacts = {
        state,
        totalCents: netOf(lines),
        ledgerCents: standing.length === 0 ? null : netOf(standing),
        online: rows.online,
        cash: rows.cash,
        refunds: rows.refunds,
        bookedRefundIds: idsOfBookedRefunds(standing),
        chargebacks: rows.chargebacks,
    };
    const money = addUpMoney(facts);
    const reversedCents = -netOf(
        standing.filter(({ kind }) => kind === AmountRowKind.Reversed),
    );
    const owedAfterAll =
        state === OrderState.NotPickedUp && reversedCents > 0
            ? facts.totalCents - money.paidCents + differenceBack(facts)
            : 0;
    return {
        ...money,
        payState: payStateOf(rows),
        toCollectCents: Math.max(
            0,
            COLLECTED_AT_PICKUP.includes(state)
                ? money.openCents
                : owedAfterAll,
        ),
    };
}

type OwnedRow = { readonly order_id: string };

function byOrder<Row extends OwnedRow>(
    rows: readonly Row[],
): ReadonlyMap<string, readonly Row[]> {
    return Map.groupBy(rows, (row) => row.order_id);
}

export async function readPaymentRows(
    scope: MedusaContainer,
    orderIds: readonly string[] | null,
): Promise<(orderId: string) => PaymentRows> {
    const ofOrders = orderIds === null ? {} : { order_id: [...orderIds] };
    const inOrder = { order: { created_at: 'ASC', id: 'ASC' } } as const;
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [allOnline, allCash, allRefunds] = await Promise.all([
        payments.listMolliePayments(ofOrders, inOrder),
        payments.listCashPayments(ofOrders, inOrder),
        payments.listRefundRecords(ofOrders, inOrder),
    ]);
    const chargebacks = Map.groupBy(
        await payments.listChargebacks(
            orderIds === null
                ? {}
                : { mollie_payment_id: allOnline.map(({ id }) => id) },
            inOrder,
        ),
        (chargeback) => chargeback.mollie_payment_id,
    );
    const online = byOrder(allOnline);
    const cash = byOrder(allCash);
    const refunds = byOrder(allRefunds);
    return (orderId) => {
        const own = online.get(orderId) ?? [];
        return {
            cash: cash.get(orderId) ?? [],
            chargebacks: own.flatMap(({ id }) => chargebacks.get(id) ?? []),
            online: own,
            refunds: refunds.get(orderId) ?? [],
        };
    };
}

export async function readMoneyRows(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<(orderId: string) => MoneyRows> {
    const ofOrders = { order_id: [...orderIds] };
    const inOrder = { order: { created_at: 'ASC', id: 'ASC' } } as const;
    const [allLines, allLedger, paymentsOf] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderLineAmounts(ofOrders, inOrder),
        scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .listAmountRows(ofOrders, inOrder),
        readPaymentRows(scope, orderIds),
    ]);
    const lines = byOrder(allLines);
    const ledger = byOrder(allLedger);
    return (orderId) => ({
        ...paymentsOf(orderId),
        ledger: ledger.get(orderId) ?? [],
        lines: lines.get(orderId) ?? [],
    });
}
