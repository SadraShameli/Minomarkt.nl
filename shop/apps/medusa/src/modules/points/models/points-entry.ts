import { model } from '@medusajs/framework/utils';
import { PointsKind, PointsState } from '@minomarkt/shared/values/order';

export const PointsEntry = model
    .define('points_entry', {
        id: model.id({ prefix: 'pointsent' }).primaryKey(),
        customer_id: model.text(),
        order_id: model.text().nullable(),
        kind: model.enum(PointsKind),
        cause: model.text(),
        points: model.number(),
        state: model.enum(PointsState),
        cart_id: model.text().nullable(),
        hold_until: model.dateTime().nullable(),
        point_value: model.number().nullable(),
        expires_at: model.dateTime().nullable(),
        reason: model.text().nullable(),
        person: model.text().nullable(),
        key: model.text().unique(),
    })
    .indexes([
        { on: ['customer_id', 'state'] },
        { on: ['order_id'], where: 'order_id IS NOT NULL' },
        { on: ['cart_id'], where: 'cart_id IS NOT NULL' },
        {
            on: ['hold_until'],
            where: "state = 'held' AND hold_until IS NOT NULL",
        },
        { on: ['expires_at'], where: 'expires_at IS NOT NULL' },
        { on: ['kind', 'created_at'] },
    ]);
