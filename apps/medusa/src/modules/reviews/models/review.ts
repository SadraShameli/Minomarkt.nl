import { model } from '@medusajs/framework/utils';
import { ReviewState } from '@minomarkt/shared/values/people';

export const Review = model
    .define('review', {
        id: model.id({ prefix: 'review' }).primaryKey(),
        dish_id: model.text(),
        order_line_id: model.text().nullable(),
        customer_id: model.text().nullable(),
        email_key: model.text().nullable(),
        name: model.text().nullable(),
        stars: model.number().nullable(),
        text: model.text().nullable(),
        state: model.enum(ReviewState).default(ReviewState.Waiting),
        answer: model.text().nullable(),
        person: model.text().nullable(),
        received_at: model.dateTime(),
        decided_at: model.dateTime().nullable(),
        answered_at: model.dateTime().nullable(),
        old_id: model.text().nullable(),
    })
    .indexes([
        { on: ['dish_id', 'state'] },
        { on: ['state', 'received_at'] },
        {
            on: ['order_line_id'],
            unique: true,
            where: 'order_line_id IS NOT NULL',
        },
        { on: ['customer_id'] },
        { on: ['email_key'], where: 'email_key IS NOT NULL' },
        { on: ['old_id'], unique: true, where: 'old_id IS NOT NULL' },
    ])
    .checks([(columns) => `${columns.stars} BETWEEN 1 AND 5`]);
