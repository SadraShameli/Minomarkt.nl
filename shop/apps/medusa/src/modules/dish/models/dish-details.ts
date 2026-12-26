import { model } from '@medusajs/framework/utils';
import { DishUnit } from '@minomarkt/shared/values/catalogue';

export const DishDetails = model
    .define('dish_details', {
        id: model.id({ prefix: 'dishdet' }).primaryKey(),
        product_id: model.text().unique(),
        available: model.boolean().default(true),
        position: model.number().default(0),
        packaged: model.boolean().nullable(),
        usage_text: model.text().nullable(),
        deposit_cents: model.number().default(0),
        preorder_day: model.text().nullable(),
        order_until: model.dateTime().nullable(),
        unit: model.enum(DishUnit).default(DishUnit.Piece),
        low_stock_at: model.number().nullable(),
        one_per_order: model.boolean().default(false),
        mail_note: model.text().nullable(),
        hidden: model.boolean().default(false),
        related_title: model.text().nullable(),
        related_text: model.text().nullable(),
        related_button: model.text().nullable(),
        related_address: model.text().nullable(),
        related_new_tab: model.boolean().default(false),
        extras: model.array().default([]),
        allergens_checked_by: model.text().nullable(),
        allergens_checked_at: model.dateTime().nullable(),
        off_until: model.dateTime().nullable(),
        off_by: model.text().nullable(),
        publish_at: model.dateTime().nullable(),
        search_title: model.text().nullable(),
        search_description: model.text().nullable(),
        sales_rank: model.number().nullable(),
    })
    .indexes([
        { on: ['available'], where: 'available = false' },
        { on: ['off_until'], where: 'off_until IS NOT NULL' },
        { on: ['publish_at'], where: 'publish_at IS NOT NULL' },
        { on: ['preorder_day'], where: 'preorder_day IS NOT NULL' },
        { on: ['position'] },
        { on: ['sales_rank'], where: 'sales_rank IS NOT NULL' },
    ]);
