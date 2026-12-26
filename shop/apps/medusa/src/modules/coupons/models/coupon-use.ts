import { model } from '@medusajs/framework/utils';
import { CouponUseState } from '@minomarkt/shared/values/order';

export const CouponUse = model
    .define('coupon_use', {
        id: model.id({ prefix: 'coupuse' }).primaryKey(),
        promotion_id: model.text(),
        cart_id: model.text().nullable(),
        order_id: model.text().nullable(),
        customer_id: model.text().nullable(),
        email_key: model.text().nullable(),
        phone_key: model.text().nullable(),
        state: model.enum(CouponUseState).default(CouponUseState.Held),
        hold_until: model.dateTime().nullable(),
    })
    .indexes([
        {
            on: ['cart_id', 'promotion_id'],
            unique: true,
            where: "state <> 'given_back'",
        },
        {
            on: ['order_id', 'promotion_id'],
            unique: true,
            where: "state <> 'given_back'",
        },
        { on: ['promotion_id', 'customer_id'] },
        { on: ['promotion_id', 'email_key'] },
        { on: ['promotion_id', 'phone_key'] },
        { on: ['customer_id'], where: 'customer_id IS NOT NULL' },
        { on: ['email_key'], where: 'email_key IS NOT NULL' },
        { on: ['phone_key'], where: 'phone_key IS NOT NULL' },
        {
            on: ['hold_until'],
            where: "state = 'held' AND hold_until IS NOT NULL",
        },
    ]);
