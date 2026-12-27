import { model } from '@medusajs/framework/utils';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import { FormRequestEvent } from './form-request-event';

export const FormRequest = model
    .define('form_request', {
        id: model.id({ prefix: 'formreq' }).primaryKey(),
        form: model.enum(FormKind),
        box: model.enum(RequestBox),
        read: model.boolean().default(false),
        closed_at: model.dateTime().nullable(),
        assigned_to: model.text().nullable(),
        revision: model.number().default(1),
        name: model.text().nullable(),
        email: model.text().nullable(),
        phone: model.text().nullable(),
        answers: model.json(),
        page: model.text().nullable(),
        repeat_key: model.text().nullable(),
        last_touched_at: model.dateTime(),
        language: model.text().default(DEFAULT_LOCALE),
        events: model.hasMany(() => FormRequestEvent, {
            mappedBy: 'request',
        }),
    })
    .cascades({ delete: ['events'] })
    .indexes([
        { on: ['box', 'created_at'] },
        { on: ['form', 'repeat_key'] },
        { on: ['email'] },
        { on: ['phone'] },
        { on: ['closed_at'] },
        { on: ['last_touched_at'] },
    ]);
