import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { addMinutes } from '@minomarkt/shared/dates';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    type PayMethod,
    type PayState,
    RefundPurpose,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import {
    payState,
    TO_BE_PICKED_UP,
} from '@minomarkt/shared/values/order-steps';

import { LEDGER_MODULE } from '~/modules/ledger/index';
import type { LedgerService } from '~/modules/ledger/service';
import type { OrderRow } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { CashPayment } from '~/modules/payments/models/cash-payment';
import type { Chargeback } from '~/modules/payments/models/chargeback';
import type { MolliePayment } from '~/modules/payments/models/mollie-payment';
import type { RefundRecord } from '~/modules/payments/models/refund-record';
import type { PaymentsService } from '~/modules/payments/service';
import {
    addUpMoney,
    idsOfBookedRefunds,
    type MoneyFacts,
    type OrderMoney,
} from '~/workflows/place/read-order-money';
import type { LineRow } from '~/workflows/place/save-line-amounts';
import {
    standingRows,
    type StoredRow,
} from '~/workflows/place/write-amount-rows';

export type OnlinePayment = InferTypeOf<typeof MolliePayment>;
export type CashRow = InferTypeOf<typeof CashPayment>;
export type RefundRow = InferTypeOf<typeof RefundRecord>;
export type ChargebackRow = InferTypeOf<typeof Chargeback>;

const COUNTED = {
    cash: ['id', 'order_id', 'amount_cents', 'received_at', 'taken_back_at'],
    chargebacks: ['id', 'mollie_payment_id', 'amount_cents', 'reversed_on'],
    ledger: ['id', 'order_id', 'kind', 'net_cents', 'source_id'],
    lines: ['id', 'order_id', 'amount', 'name', 'net_cents', 'part'],
    online: [
        'id',
        'order_id',
        'amount_cents',
        'made_at',
        'method',
        'outcome',
        'paid_at',
    ],
    refunds: [
        'id',
        'order_id',
        'amount_cents',
        'cash_payment_id',
        'mollie_payment_id',
        'purpose',
        'state',
    ],
} as const satisfies { [Kind in keyof MoneyRows]: Columns<Kind> };

type Columns<Kind extends keyof MoneyRows> =
    readonly (keyof MoneyRows[Kind][number])[];

type ColumnsToRead = { readonly [Kind in keyof MoneyRows]?: Columns<Kind> };

export type MoneyToCount = {
    readonly [Kind in keyof MoneyRows]: readonly Pick<
        MoneyRows[Kind][number],
        (typeof COUNTED)[Kind][number] & keyof MoneyRows[Kind][number]
    >[];
};

type PaymentsToCount = Pick<MoneyToCount, keyof PaymentRows>;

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

export function payStateOf(rows: PaymentsToCount): PayState {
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
    rows: MoneyToCount,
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
            TO_BE_PICKED_UP.includes(state) ? money.openCents : owedAfterAll,
        ),
    };
}

type OwnedRow = { readonly order_id: string };

function byOrder<Row extends OwnedRow>(
    rows: readonly Row[],
): ReadonlyMap<string, readonly Row[]> {
    return Map.groupBy(rows, (row) => row.order_id);
}

function inOrder(columns?: readonly string[]) {
    return {
        order: { created_at: 'ASC', id: 'ASC' } as const,
        ...(columns && { select: [...columns] }),
    };
}

async function readPayments(
    scope: MedusaContainer,
    orderIds: readonly string[],
    columns: ColumnsToRead,
): Promise<(orderId: string) => PaymentRows> {
    const ofOrders = { order_id: [...orderIds] };
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [allOnline, allCash, allRefunds] = await Promise.all([
        payments.listMolliePayments(ofOrders, inOrder(columns.online)),
        payments.listCashPayments(ofOrders, inOrder(columns.cash)),
        payments.listRefundRecords(ofOrders, inOrder(columns.refunds)),
    ]);
    const chargebacks = Map.groupBy(
        await payments.listChargebacks(
            { mollie_payment_id: allOnline.map(({ id }) => id) },
            inOrder(columns.chargebacks),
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

export function readPaymentRows(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<(orderId: string) => PaymentRows> {
    return readPayments(scope, orderIds, {});
}

async function readMoney(
    scope: MedusaContainer,
    orderIds: readonly string[],
    columns: ColumnsToRead,
): Promise<(orderId: string) => MoneyRows> {
    const ofOrders = { order_id: [...orderIds] };
    const [allLines, allLedger, paymentsOf] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderLineAmounts(ofOrders, inOrder(columns.lines)),
        scope
            .resolve<LedgerService>(LEDGER_MODULE)
            .listAmountRows(ofOrders, inOrder(columns.ledger)),
        readPayments(scope, orderIds, columns),
    ]);
    const lines = byOrder(allLines);
    const ledger = byOrder(allLedger);
    return (orderId) => ({
        ...paymentsOf(orderId),
        ledger: ledger.get(orderId) ?? [],
        lines: lines.get(orderId) ?? [],
    });
}

export function readMoneyRows(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<(orderId: string) => MoneyRows> {
    return readMoney(scope, orderIds, {});
}

export function readMoneyToCount(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<(orderId: string) => MoneyToCount> {
    return readMoney(scope, orderIds, COUNTED);
}

const MOLLIE_WAITS_MINUTES = 60;

export function refundChangedAt(refund: RefundRow): Date {
    const moments = {
        [RefundState.Requested]: null,
        [RefundState.Waiting]: refund.tried_at,
        [RefundState.AtMollie]: refund.accepted_at,
        [RefundState.Done]: refund.done_at,
        [RefundState.Failed]: refund.failed_at,
    } as const satisfies Readonly<Record<RefundState, Date | null>>;
    return moments[refund.state] ?? refund.requested_at;
}

export function refundTriedAgainAt(refund: RefundRow): Date | null {
    return refund.state === RefundState.Waiting
        ? addMinutes(refundChangedAt(refund), MOLLIE_WAITS_MINUTES)
        : null;
}
