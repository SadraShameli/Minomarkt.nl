import { model } from '@medusajs/framework/utils';
import { BookingState } from '@minomarkt/shared/values/order';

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
    })
    .indexes([
        { on: ['cart_id'], unique: true, where: "state = 'active'" },
        { on: ['order_id'], unique: true, where: "state = 'active'" },
        { on: ['day', 'starts_at'] },
        {
            on: ['hold_until'],
            where: "state = 'active' AND hold_until IS NOT NULL",
        },
    ]);
