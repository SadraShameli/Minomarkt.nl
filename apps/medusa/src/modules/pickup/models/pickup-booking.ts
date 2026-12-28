import { model } from '@medusajs/framework/utils';
import { BookingState } from '@minomarkt/shared/values/order';

import type { StoredMove } from '~/modules/pickup/stored-move';

export const PickupBooking = model
    .define('pickup_booking', {
        id: model.id({ prefix: 'pickbook' }).primaryKey(),
        day: model.text(),
        starts_at: model.dateTime(),
        ends_at: model.dateTime(),
        cart_id: model.text().nullable(),
        order_id: model.text().nullable(),
        hold_until: model.dateTime().nullable(),
        state: model.enum(BookingState).default(BookingState.Active),
        over_limit: model.boolean().default(false),
        person: model.text().nullable(),
        last_move: model.json<StoredMove>().nullable(),
    })
    .indexes([
        { on: ['cart_id'], unique: true, where: "state = 'active'" },
        { on: ['order_id'], unique: true, where: "state = 'active'" },
        { on: ['day', 'starts_at'] },
        {
            on: ['hold_until'],
            where: "state = 'active' AND hold_until IS NOT NULL",
        },
        {
            name: 'IDX_pickup_booking_of_order',
            on: ['order_id'],
            where: 'order_id IS NOT NULL',
        },
        {
            on: ['starts_at'],
            where: "state = 'active' AND order_id IS NOT NULL",
        },
        {
            on: ['ends_at'],
            where: "state = 'active' AND order_id IS NOT NULL",
        },
        {
            name: 'IDX_pickup_booking_last_move',
            on: ['updated_at'],
            where: 'last_move IS NOT NULL',
        },
    ]);
