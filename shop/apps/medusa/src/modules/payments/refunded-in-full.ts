import type { InferTypeOf } from '@medusajs/framework/types';
import { PaymentOutcome, RefundState } from '@minomarkt/shared/values/order';

import type { CashPayment } from './models/cash-payment.ts';
import type { MolliePayment } from './models/mollie-payment.ts';
import type { RefundRecord } from './models/refund-record.ts';
import type { PaymentsService } from './service.ts';

const MONEY_IS_BACK: ReadonlySet<RefundState> = new Set([
    RefundState.AtMollie,
    RefundState.Done,
]);

type Payment = Pick<
    InferTypeOf<typeof CashPayment> | InferTypeOf<typeof MolliePayment>,
    'amount_cents' | 'id' | 'order_id'
>;

type Refund = Pick<
    InferTypeOf<typeof RefundRecord>,
    'amount_cents' | 'cash_payment_id' | 'id' | 'mollie_payment_id' | 'state'
>;

export function ordersRefundedInFull(
    payments: readonly Payment[],
    refunds: readonly Refund[],
    refundBeingBooked: string | null = null,
): Set<string> {
    const back = refunds.filter(
        ({ id, state }) =>
            MONEY_IS_BACK.has(state) ||
            (id === refundBeingBooked && state !== RefundState.Failed),
    );
    const left = new Map<string, number>();
    const orders = new Set<string>();
    for (const { amount_cents: paid, id, order_id: orderId } of payments) {
        const ofPayment = back.filter(
            (refund) =>
                refund.mollie_payment_id === id ||
                refund.cash_payment_id === id,
        );
        const refunded = ofPayment.reduce(
            (sum, { amount_cents: cents }) => sum + cents,
            0,
        );
        left.set(orderId, (left.get(orderId) ?? 0) + paid - refunded);
        if (ofPayment.length > 0) {
            orders.add(orderId);
        }
    }
    return new Set(
        [...orders].filter((orderId) => (left.get(orderId) ?? 0) <= 0),
    );
}

export async function readRefundedInFull(
    service: PaymentsService,
    orderIds: readonly string[],
    refundBeingBooked: string | null = null,
): Promise<Set<string>> {
    const ofOrders = { order_id: [...orderIds] };
    const [online, cash, refunds] = await Promise.all([
        service.listMolliePayments({
            ...ofOrders,
            outcome: PaymentOutcome.Booked,
        }),
        service.listCashPayments({ ...ofOrders, taken_back_at: null }),
        service.listRefundRecords(ofOrders),
    ]);
    return ordersRefundedInFull(
        [...online, ...cash],
        refunds,
        refundBeingBooked,
    );
}
