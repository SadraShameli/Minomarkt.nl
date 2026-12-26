import type { MedusaContainer } from '@medusajs/framework/types';
import {
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
    PayMethod,
} from '@minomarkt/shared/values/order';

import type { OrderRow } from '../../../src/modules/orders/history.ts';
import { PAYMENTS_MODULE } from '../../../src/modules/payments/index.ts';
import type { AttemptRow } from '../../../src/workflows/payments/attempts.ts';

const PLACED_AT = new Date('2027-01-09T12:00:00Z');

export const ORDER: OrderRow = {
    id: 'ordrec_invented',
    order_id: 'order_invented',
    state: OrderState.WaitingForPayment,
    visible_number: 1001,
    access_key: 'invented',
    way_to_pay: 'online',
    channel: 'site',
    email_key: null,
    phone_key: null,
    origin: null,
    origin_detail: null,
    hold_until: null,
    preorder_day: null,
    review_notice: false,
    review_objection: false,
    pickup_confirmed: true,
    handed_over_together: false,
    measuring: null,
    google_review_asked_at: null,
    wants_account: false,
    withdrawal_asked_at: null,
    placed_at: PLACED_AT,
    received_at: null,
    picked_up_at: null,
    ended_at: null,
    created_at: PLACED_AT,
    updated_at: PLACED_AT,
    deleted_at: null,
};

export const WANTED = {
    orderId: ORDER.order_id,
    amountCents: 2500,
    method: PayMethod.Ideal,
    purpose: PaymentPurpose.Order,
} as const;

export function pretendPayments() {
    const rows = new Map<string, AttemptRow>();
    const service = {
        listMolliePayments: async ({
            order_id: orderId,
        }: Partial<AttemptRow>) =>
            [...rows.values()]
                .filter((row) => row.order_id === orderId)
                .toSorted((first, second) => second.attempt - first.attempt),
        createMolliePayments: async (
            values: Partial<AttemptRow> & Pick<AttemptRow, 'id'>,
        ) => {
            const now = new Date();
            const row: AttemptRow = {
                mollie_id: null,
                order_id: ORDER.order_id,
                payment_session_id: null,
                payment_id: null,
                attempt: 1,
                method: null,
                amount_cents: 0,
                state: PaymentState.Creating,
                purpose: PaymentPurpose.Order,
                key: values.id,
                pay_address: null,
                can_be_closed: false,
                outcome: PaymentOutcome.None,
                made_at: null,
                paid_at: null,
                ended_at: null,
                created_at: now,
                updated_at: now,
                deleted_at: null,
                ...values,
            };
            rows.set(row.id, row);
            return row;
        },
        updateMolliePayments: async ({
            id,
            ...values
        }: Partial<AttemptRow> & Pick<AttemptRow, 'id'>) => {
            const known = rows.get(id);
            if (!known) {
                throw new Error(`No attempt ${id}`);
            }
            const row = { ...known, ...values };
            rows.set(id, row);
            return row;
        },
    };
    const scope = {
        resolve: (name: string) =>
            name === PAYMENTS_MODULE ? service : undefined,
    } as unknown as MedusaContainer;
    return { rows, scope, service };
}
