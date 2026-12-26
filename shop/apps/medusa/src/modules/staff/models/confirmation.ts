import { model } from '@medusajs/framework/utils';

export const Confirmation = model
    .define('confirmation', {
        id: model.id({ prefix: 'conf' }).primaryKey(),
        code_hash: model.text().unique(),
        action: model.text(),
        content: model.json(),
        person: model.text(),
        expires_at: model.dateTime(),
        used_at: model.dateTime().nullable(),
    })
    .indexes([{ on: ['person', 'action'] }, { on: ['expires_at'] }]);
