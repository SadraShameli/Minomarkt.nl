import { model } from '@medusajs/framework/utils';

export const PriceChange = model
    .define('price_change', {
        id: model.id({ prefix: 'pricechg' }).primaryKey(),
        variant_id: model.text(),
        price_cents: model.number(),
        offer_cents: model.number().nullable(),
        valid_from: model.dateTime(),
        valid_to: model.dateTime().nullable(),
    })
    .indexes([
        { on: ['variant_id', 'valid_from'] },
    ]);
