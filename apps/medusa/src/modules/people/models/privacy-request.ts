import { model } from '@medusajs/framework/utils';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';

export const PrivacyRequest = model
    .define('privacy_request', {
        id: model.id({ prefix: 'privreq' }).primaryKey(),
        kind: model.enum(PrivacyKind),
        contact: model.text().nullable(),
        language: model.text().default(DEFAULT_LOCALE),
        state: model.enum(PrivacyState).default(PrivacyState.Asked),
        waits_for_orders: model.boolean().default(false),
        person: model.text().nullable(),
        source_states: model.json().nullable(),
        attempts: model.number().default(0),
        next_attempt_at: model.dateTime().nullable(),
        done_at: model.dateTime().nullable(),
        file: model.text().nullable(),
        file_ends_at: model.dateTime().nullable(),
        email_key: model.text().nullable(),
        phone_key: model.text().nullable(),
    })
    .indexes([
        { on: ['state', 'next_attempt_at'] },
        { on: ['email_key'] },
        { on: ['phone_key'] },
        { on: ['file_ends_at'] },
        { on: ['done_at'] },
    ]);
