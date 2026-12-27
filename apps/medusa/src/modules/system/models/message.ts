import { model } from '@medusajs/framework/utils';
import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';

export const Message = model
    .define('message', {
        id: model.id({ prefix: 'msg' }).primaryKey(),
        key: model.text().unique(),
        kind: model.text(),
        channel: model.enum(MessageChannel),
        place: model.text().nullable(),
        receiver: model.text().nullable(),
        subject: model.text(),
        person: model.text().nullable(),
        values: model.text().nullable(),
        about: model.array().default([]),
        state: model.enum(MessageState).default(MessageState.Open),
        result: model.text().nullable(),
        due_at: model.dateTime(),
        lease_until: model.dateTime().nullable(),
        sent_at: model.dateTime().nullable(),
        service_number: model.text().nullable(),
        attempts: model.number().default(0),
        last_error: model.text().nullable(),
    })
    .indexes([
        { on: ['state', 'due_at'] },
        { on: ['subject'] },
        {
            name: 'IDX_message_stock_below',
            on: ['key'],
            where: "kind = 'stock_below'",
        },
        { on: ['kind', 'created_at'] },
        {
            name: 'IDX_message_sent_with_values',
            on: ['sent_at'],
            where: "state = 'sent' AND values IS NOT NULL",
        },
        { on: ['person'], where: 'person IS NOT NULL' },
        { on: ['about'], type: 'GIN' },
        { on: ['receiver'], where: 'receiver IS NOT NULL' },
        { on: ['service_number'], where: 'service_number IS NOT NULL' },
        { on: ['created_at'] },
        {
            name: 'IDX_message_last_sent',
            on: ['channel', 'sent_at'],
            where: "state = 'sent'",
        },
        {
            name: 'IDX_message_last_error',
            on: ['channel', 'updated_at'],
            where: 'last_error IS NOT NULL',
        },
    ]);
