import { model } from '@medusajs/framework/utils';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';

export const Chargeback = model
    .define('chargeback', {
        id: model.id({ prefix: 'chargeb' }).primaryKey(),
        mollie_id: model.text().unique(),
        mollie_payment_id: model.text(),
        amount_cents: model.number(),
        charged_back_on: model.text(),
        reversed_on: model.text().nullable(),
        lines: model.json<readonly LineAmounts[]>().nullable(),
    })
    .indexes([
        { on: ['mollie_payment_id'] },
        { on: ['charged_back_on'] },
        {
            name: 'IDX_chargeback_not_reversed',
            on: ['charged_back_on'],
            where: 'reversed_on IS NULL',
        },
    ]);
