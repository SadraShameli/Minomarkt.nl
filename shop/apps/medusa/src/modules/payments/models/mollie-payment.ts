import { model } from '@medusajs/framework/utils';
import {
    PayMethod,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
} from '@minomarkt/shared/values/order';

export const MolliePayment = model
    .define('mollie_payment', {
        id: model.id({ prefix: 'molpay' }).primaryKey(),
        mollie_id: model.text().unique().nullable(),
        order_id: model.text(),
        payment_session_id: model.text().nullable(),
        payment_id: model.text().nullable(),
        attempt: model.number().default(1),
        method: model.enum(PayMethod).nullable(),
        amount_cents: model.number(),
        state: model.enum(PaymentState).default(PaymentState.Creating),
        purpose: model.enum(PaymentPurpose).default(PaymentPurpose.Order),
        key: model.text().unique(),
        pay_address: model.text().nullable(),
        can_be_closed: model.boolean().default(false),
        outcome: model.enum(PaymentOutcome).default(PaymentOutcome.None),
        made_at: model.dateTime().nullable(),
        paid_at: model.dateTime().nullable(),
        ended_at: model.dateTime().nullable(),
    })
    .indexes([
        { on: ['order_id', 'attempt'] },
        { on: ['payment_session_id'], where: 'payment_session_id IS NOT NULL' },
        { on: ['payment_id'], where: 'payment_id IS NOT NULL' },
        { on: ['state'], where: "state IN ('creating', 'open', 'pending')" },
        { on: ['outcome'], where: "outcome IN ('paid_back', 'shown')" },
        { on: ['paid_at'], where: 'paid_at IS NOT NULL' },
        {
            name: 'IDX_mollie_payment_not_settled',
            on: ['state', 'created_at'],
            where: "outcome = 'none'",
        },
    ]);
