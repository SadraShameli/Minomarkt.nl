import { model } from '@medusajs/framework/utils';
import { AmountPart, AmountRowKind } from '@minomarkt/shared/values/order';

export const AmountRow = model
    .define('amount_row', {
        id: model.id({ prefix: 'amrow' }).primaryKey(),
        order_id: model.text(),
        kind: model.enum(AmountRowKind),
        source_id: model.text(),
        vat_rate: model.number(),
        part: model.enum(AmountPart),
        gross_cents: model.number(),
        package_cents: model.number(),
        coupon_cents: model.number(),
        points_cents: model.number(),
        net_cents: model.number(),
        base_cents: model.number(),
        vat_cents: model.number(),
        booked_on: model.text(),
        tax_day: model.text(),
    })
    .indexes([
        { on: ['source_id', 'kind', 'vat_rate', 'part'], unique: true },
        { on: ['order_id'] },
        { on: ['booked_on'] },
        { on: ['tax_day'] },
    ])
    .checks([
        {
            name: 'amount_row_net_of_discounts',
            expression:
                'net_cents = gross_cents - package_cents - coupon_cents - points_cents',
        },
        {
            name: 'amount_row_net_of_vat',
            expression: 'net_cents = base_cents + vat_cents',
        },
    ]);
