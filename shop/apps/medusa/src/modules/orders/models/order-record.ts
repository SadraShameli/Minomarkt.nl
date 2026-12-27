import { model } from '@medusajs/framework/utils';
import {
    OrderSource,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';

export const OrderRecord = model
    .define('order_record', {
        id: model.id({ prefix: 'ordrec' }).primaryKey(),
        order_id: model.text().unique(),
        state: model.enum(OrderState),
        visible_number: model.number().unique(),
        access_key: model.text().unique(),
        way_to_pay: model.enum(WayToPay),
        channel: model.enum([Channel.Site, Channel.Dashboard]),
        email_key: model.text().nullable(),
        phone_key: model.text().nullable(),
        origin: model.enum(OrderSource).nullable(),
        origin_detail: model.text().nullable(),
        hold_until: model.dateTime().nullable(),
        preorder_day: model.text().nullable(),
        review_notice: model.boolean().default(false),
        review_objection: model.boolean().default(false),
        pickup_confirmed: model.boolean().default(false),
        handed_over_together: model.boolean().default(false),
        measuring: model.json().nullable(),
        google_review_asked_at: model.dateTime().nullable(),
        wants_account: model.boolean().default(false),
        withdrawal_asked_at: model.dateTime().nullable(),
        placed_at: model.dateTime(),
        received_at: model.dateTime().nullable(),
        picked_up_at: model.dateTime().nullable(),
        ended_at: model.dateTime().nullable(),
    })
    .indexes([
        { on: ['state'] },
        { on: ['email_key'], where: 'email_key IS NOT NULL' },
        { on: ['phone_key'], where: 'phone_key IS NOT NULL' },
        { on: ['hold_until'], where: 'hold_until IS NOT NULL' },
        { on: ['preorder_day'], where: 'preorder_day IS NOT NULL' },
        { on: ['placed_at'] },
        { on: ['received_at'], where: 'received_at IS NOT NULL' },
        { on: ['picked_up_at'], where: 'picked_up_at IS NOT NULL' },
        { on: ['ended_at'], where: 'ended_at IS NOT NULL' },
        { on: ['updated_at'] },
        {
            name: 'IDX_order_record_asked_account',
            on: ['received_at'],
            where: 'wants_account AND received_at IS NOT NULL',
        },
    ]);
