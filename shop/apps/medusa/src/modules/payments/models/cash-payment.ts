import { model } from '@medusajs/framework/utils';

export const CashPayment = model
    .define('cash_payment', {
        id: model.id({ prefix: 'cashpay' }).primaryKey(),
        order_id: model.text(),
        payment_id: model.text(),
        amount_cents: model.number(),
        received_at: model.dateTime(),
        person: model.text().nullable(),
        taken_back_at: model.dateTime().nullable(),
        taken_back_by: model.text().nullable(),
        taken_back_reason: model.text().nullable(),
    })
    .indexes([
        { on: ['order_id'], unique: true, where: 'taken_back_at IS NULL' },
        { on: ['order_id', 'received_at'] },
        { on: ['payment_id'] },
        { on: ['received_at'] },
    ]);
