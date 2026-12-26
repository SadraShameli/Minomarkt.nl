import { model } from '@medusajs/framework/utils';

export const CouponRule = model
    .define('coupon_rule', {
        id: model.id({ prefix: 'couprule' }).primaryKey(),
        promotion_id: model.text().unique(),
        minimum_cents: model.number().nullable(),
        maximum_cents: model.number().nullable(),
        not_with_offers: model.boolean().default(false),
        only_dishes: model.array().default([]),
        only_categories: model.array().default([]),
        not_dishes: model.array().default([]),
        not_categories: model.array().default([]),
        max_items: model.number().nullable(),
        allowed_emails: model.text().nullable(),
        stands_alone: model.boolean().default(false),
        times_per_person: model.number().nullable(),
        times_in_total: model.number().nullable(),
        welcome_offer: model.boolean().default(false),
        note: model.text().nullable(),
    })
    .indexes([
        { on: ['welcome_offer'], where: 'welcome_offer = true' },
    ]);
