import { model } from '@medusajs/framework/utils';
import { VatClass } from '@minomarkt/shared/values/order';

export const VatRate = model
    .define('vat_rate', {
        id: model.id({ prefix: 'vatrate' }).primaryKey(),
        class: model.enum(VatClass),
        rate: model.number(),
        valid_from: model.text(),
        person: model.text().nullable(),
    })
    .indexes([
        { on: ['class', 'valid_from'], unique: true },
    ]);
