import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import {
    AmountRowKind,
    OrderState,
    type PayState,
    RefundPurpose,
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

export interface MoneyRows {
    readonly cash: readonly CashRow[];
    readonly chargebacks: readonly ChargebackRow[];
    readonly ledger: readonly StoredRow[];
    readonly lines: readonly LineRow[];
    readonly online: readonly OnlinePayment[];
    readonly refunds: readonly RefundRow[];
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

function netOf(rows: readonly { readonly net_cents: number }[]): number {
    return rows.reduce((total, { net_cents }) => total + net_cents, 0);
}

export function moneyForStaff(
    state: OrderState,
    { cash, chargebacks, ledger, lines, online, refunds }: MoneyRows,
): MoneyForStaff {
    const standing = standingRows(ledger);
    const facts: MoneyFacts = {
        state,
        totalCents: netOf(lines),
        ledgerCents: standing.length === 0 ? null : netOf(standing),
        online,
        cash,
        refunds,
        chargebacks,
    };
    const money = addUpMoney(facts);
    const { refundedCents: differenceCents } = addUpMoney({
        ...facts,
        refunds: refunds.filter(
            ({ purpose }) => purpose === RefundPurpose.Difference,
        ),
    });
    const reversedCents = -netOf(
        standing.filter(({ kind }) => kind === AmountRowKind.Reversed),
    );
    const owedAfterAll =
        state === OrderState.NotPickedUp && reversedCents > 0
            ? facts.totalCents - money.paidCents + differenceCents
            : 0;
    return {
        ...money,
        payState: payState(
            money.paidCents - differenceCents,
            money.refundedCents - differenceCents,
            money.chargedBackCents,
        ),
        toCollectCents: Math.max(
            0,
            COLLECTED_AT_PICKUP.includes(state)
                ? money.openCents
                : owedAfterAll,
        ),
    };
}

export async function readMoneyRows(
    scope: MedusaContainer,
    records: readonly OrderRow[],
): Promise<ReadonlyMap<string, MoneyRows>> {
    const ofOrders = { order_id: records.map((record) => record.order_id) };
    const inOrder = { order: { created_at: 'ASC', id: 'ASC' } } as const;
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [lines, ledger, online, cash, refunds] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderLineAmounts(ofOrders, inOrder),
        scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .listAmountRows(ofOrders, inOrder),
        payments.listMolliePayments(ofOrders, inOrder),
        payments.listCashPayments(ofOrders, inOrder),
        payments.listRefundRecords(ofOrders, inOrder),
    ]);
    const chargebacks = await payments.listChargebacks(
        { mollie_payment_id: online.map(({ id }) => id) },
        inOrder,
    );
    return new Map(
        records.map(({ order_id: orderId }) => {
            const isOwn = (row: { readonly order_id: string }): boolean =>
                row.order_id === orderId;
            const ownOnline = online.filter(isOwn);
            return [
                orderId,
                {
                    cash: cash.filter(isOwn),
                    chargebacks: chargebacks.filter((chargeback) =>
                        ownOnline.some(
                            ({ id }) => id === chargeback.mollie_payment_id,
                        ),
                    ),
                    ledger: ledger.filter(isOwn),
                    lines: lines.filter(isOwn),
                    online: ownOnline,
                    refunds: refunds.filter(isOwn),
                },
            ];
        }),
    );
}
