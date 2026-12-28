import { model } from '@medusajs/framework/utils';
import { LinkKind } from '@minomarkt/shared/values/people';

export const OneTimeLink = model
    .define('one_time_link', {
        id: model.id({ prefix: 'link' }).primaryKey(),
        kind: model.enum(LinkKind),
        code_hash: model.text().unique(),
        subject: model.text().nullable(),
        target: model.text().nullable(),
        expires_at: model.dateTime().nullable(),
        used_at: model.dateTime().nullable(),
    })
    .indexes([{ on: ['kind', 'subject'] }, { on: ['expires_at'] }]);
