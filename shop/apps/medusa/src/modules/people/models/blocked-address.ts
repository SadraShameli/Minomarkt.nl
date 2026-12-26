import { model } from '@medusajs/framework/utils';
import { BlockReason } from '@minomarkt/shared/values/people';

export const BlockedAddress = model
    .define('blocked_address', {
        id: model.id({ prefix: 'blocked' }).primaryKey(),
        email_key: model.text(),
        reason: model.enum(BlockReason),
        time: model.dateTime(),
        released_by: model.text().nullable(),
    })
    .indexes([{ on: ['email_key'] }]);
