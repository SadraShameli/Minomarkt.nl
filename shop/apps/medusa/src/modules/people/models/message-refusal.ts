import { model } from '@medusajs/framework/utils';
import { RefusalKind } from '@minomarkt/shared/values/people';

export const MessageRefusal = model
    .define('message_refusal', {
        id: model.id({ prefix: 'refusal' }).primaryKey(),
        email_key: model.text().nullable(),
        phone_key: model.text().nullable(),
        kind: model.enum(RefusalKind),
        stop_key: model.text().nullable(),
        time: model.dateTime(),
    })
    .indexes([
        { on: ['email_key', 'kind'] },
        { on: ['phone_key', 'kind'] },
        { on: ['stop_key'] },
    ]);
