import { model } from '@medusajs/framework/utils';
import type { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { AmountPart } from '@minomarkt/shared/values/order';

export const OrderLineAmount = model
    .define('order_line_amount', {
        id: model.id({ prefix: 'ordline' }).primaryKey(),
        order_id: model.text(),
        line_item_id: model.text(),
        amount: model.number(),
        name: model.text(),
        choices: model.json<OrderedChoices>().nullable(),
        vat_rate: model.number(),
        part: model.enum(AmountPart),
        gross_cents: model.number(),
        package_cents: model.number(),
        coupon_cents: model.number(),
        points_cents: model.number(),
        net_cents: model.number(),
        vat_cents: model.number(),
        deposit_in_price_cents: model.number().default(0),
        refunded_amount: model.number().default(0),
        refunded_gross_cents: model.number().default(0),
        refunded_package_cents: model.number().default(0),
        refunded_coupon_cents: model.number().default(0),
        refunded_points_cents: model.number().default(0),
        refunded_net_cents: model.number().default(0),
        refunded_vat_cents: model.number().default(0),
    })
    .indexes([
        { on: ['line_item_id', 'part'], unique: true },
        { on: ['order_id'] },
    ]);
