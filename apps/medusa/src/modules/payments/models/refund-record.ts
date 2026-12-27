import { model } from '@medusajs/framework/utils';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import {
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';

import type { StockBack } from '~/modules/payments/stock-back';

export const RefundRecord = model
    .define('refund_record', {
        id: model.id({ prefix: 'refrec' }).primaryKey(),
        order_id: model.text(),
        mollie_payment_id: model.text().nullable(),
        cash_payment_id: model.text().nullable(),
        refund_id: model.text().nullable(),
        mollie_refund_id: model.text().nullable(),
        purpose: model.enum(RefundPurpose),
        change_id: model.text().nullable(),
        retry_of: model.text().nullable(),
        amount_cents: model.number(),
        way: model.enum(RefundWay),
        key: model.text().unique(),
        state: model.enum(RefundState).default(RefundState.Requested),
        source: model.enum(RefundSource),
        lines: model.json<readonly LineAmounts[]>().nullable(),
        stock_back: model.json<StockBack>().nullable(),
        stock_back_at: model.dateTime().nullable(),
        reason: model.text().nullable(),
        person: model.text().nullable(),
        requested_at: model.dateTime(),
        tried_at: model.dateTime().nullable(),
        accepted_at: model.dateTime().nullable(),
        done_at: model.dateTime().nullable(),
        failed_at: model.dateTime().nullable(),
    })
    .indexes([
        { on: ['mollie_refund_id', 'purpose'], unique: true },
        { on: ['order_id'] },
        { on: ['mollie_payment_id'], where: 'mollie_payment_id IS NOT NULL' },
        { on: ['cash_payment_id'], where: 'cash_payment_id IS NOT NULL' },
        { on: ['refund_id'], where: 'refund_id IS NOT NULL' },
        {
            on: ['state'],
            where: "state IN ('requested', 'waiting', 'at_mollie')",
        },
        { on: ['requested_at'] },
        { on: ['updated_at'] },
    ])
    .checks([
        {
            name: 'refund_record_one_payment',
            expression: 'num_nonnulls(mollie_payment_id, cash_payment_id) = 1',
        },
    ]);
