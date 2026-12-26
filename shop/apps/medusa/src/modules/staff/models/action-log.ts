import { model } from '@medusajs/framework/utils';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';

export const ActionLog = model
    .define('action_log', {
        id: model.id({ prefix: 'log' }).primaryKey(),
        key: model.text().unique(),
        person: model.text().nullable(),
        role: model.enum(Role).nullable(),
        channel: model.enum([
            Channel.Dashboard,
            Channel.Telegram,
            Channel.System,
        ]),
        action: model.text(),
        subject: model.text().nullable(),
        result: model.enum(ActionResult),
        details: model.json().nullable(),
        time: model.dateTime(),
    })
    .indexes([
        { on: ['time'] },
        { on: ['subject', 'time'] },
        { on: ['person', 'time'] },
        { on: ['action', 'time'] },
    ]);
