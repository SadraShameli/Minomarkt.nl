import { model } from '@medusajs/framework/utils';
import { ReviewRequestState } from '@minomarkt/shared/values/people';

export const ReviewRequest = model
    .define('review_request', {
        id: model.id({ prefix: 'revreq' }).primaryKey(),
        order_id: model.text().unique(),
        due_at: model.dateTime().nullable(),
        sent_at: model.dateTime().nullable(),
        state: model
            .enum(ReviewRequestState)
            .default(ReviewRequestState.Planned),
    })
    .indexes([{ on: ['state', 'due_at'] }]);
