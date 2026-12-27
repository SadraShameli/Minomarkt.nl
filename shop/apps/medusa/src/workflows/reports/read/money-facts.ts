import type { MedusaContainer } from '@medusajs/framework/types';
import { AmountRowKind } from '@minomarkt/shared/values/order';

import {
    standingRows,
    type StoredRow,
} from '~/workflows/place/write-amount-rows';
import {
    moneyForStaff,
    type MoneyRows,
    readMoneyRows,
} from '~/workflows/staff-orders/read/order-money';
import { type ReportOrder, type WayPaid, wayPaid } from './order-facts.ts';

export const SALE_KINDS: readonly AmountRowKind[] = [
    AmountRowKind.Sale,
    AmountRowKind.Change,
];

export const REFUND_KINDS: readonly AmountRowKind[] = [
    AmountRowKind.Refund,
    AmountRowKind.RefundFailed,
];

export const CHARGEBACK_KINDS: readonly AmountRowKind[] = [
    AmountRowKind.Chargeback,
    AmountRowKind.ChargebackReversed,
];

export const BACK_KINDS: readonly AmountRowKind[] = [
    ...REFUND_KINDS,
    ...CHARGEBACK_KINDS,
];

export interface SplitRows {
    readonly chargebacks: readonly StoredRow[];
    readonly dropped: readonly StoredRow[];
    readonly refunds: readonly StoredRow[];
    readonly sales: readonly StoredRow[];
}

export interface OrderMoneyFacts {
    readonly cashCents: number;
    readonly chargedBackCents: number;
    readonly isRefunded: boolean;
    readonly openCents: number;
    readonly paidCents: number;
    readonly refundedCents: number;
    readonly valueCents: number;
    readonly way: WayPaid;
}

export interface OrderWithMoney extends ReportOrder {
    readonly facts: OrderMoneyFacts;
    readonly money: MoneyRows;
}

export function netOf(rows: readonly StoredRow[]): number {
    return rows.reduce((total, { net_cents }) => total + net_cents, 0);
}

export function splitRows(rows: readonly StoredRow[]): SplitRows {
    const standing = standingRows(rows);
    const lastSale = standing.findLastIndex(
        ({ kind }) => kind === AmountRowKind.Sale,
    );
    const ofKinds = (kinds: readonly AmountRowKind[]): StoredRow[] =>
        standing.filter(({ kind }) => kinds.includes(kind));
    const isMoved = ({ kind }: StoredRow, place: number): boolean =>
        kind === AmountRowKind.Reversed && place < lastSale;
    return {
        chargebacks: ofKinds(CHARGEBACK_KINDS),
        dropped: standing.filter(
            (row, place) =>
                row.kind === AmountRowKind.Reversed && !isMoved(row, place),
        ),
        refunds: ofKinds(REFUND_KINDS),
        sales: standing.filter(
            (row, place) =>
                SALE_KINDS.includes(row.kind) || isMoved(row, place),
        ),
    };
}

export function moneyFactsOf(
    { record }: Pick<ReportOrder, 'record'>,
    money: MoneyRows,
): OrderMoneyFacts {
    const { chargebacks, refunds, sales } = splitRows(money.ledger);
    const { openCents, paidCents, paymentsNewestFirst } = moneyForStaff(
        record.state,
        money,
    );
    const valueCents = netOf(sales);
    const refundedCents = 0 - netOf(refunds);
    return {
        cashCents: paymentsNewestFirst
            .filter(({ isOnline }) => !isOnline)
            .reduce(
                (total, payment) =>
                    total + payment.paidCents - payment.refundedCents,
                0,
            ),
        chargedBackCents: 0 - netOf(chargebacks),
        isRefunded: refundedCents > 0 && refundedCents >= valueCents,
        openCents: Math.max(0, openCents),
        paidCents,
        refundedCents,
        valueCents,
        way: wayPaid(record, money),
    };
}

export async function addMoney(
    scope: MedusaContainer,
    orders: readonly ReportOrder[],
): Promise<OrderWithMoney[]> {
    const moneyOf = await readMoneyRows(
        scope,
        orders.map(({ record }) => record.order_id),
    );
    return orders.map((order) => {
        const money = moneyOf(order.record.order_id);
        return { ...order, facts: moneyFactsOf(order, money), money };
    });
}
