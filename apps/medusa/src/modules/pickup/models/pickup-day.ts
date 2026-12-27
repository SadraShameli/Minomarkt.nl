import { model } from '@medusajs/framework/utils';

export const PickupDay = model.define('pickup_day', {
    id: model.id({ prefix: 'pickday' }).primaryKey(),
    day: model.text().unique(),
    closed: model.boolean().default(false),
    closed_at: model.dateTime().nullable(),
    opens: model.text().nullable(),
    closes: model.text().nullable(),
    reason: model.text().nullable(),
    person: model.text().nullable(),
});
