import { model } from '@medusajs/framework/utils';
import { SignupState } from '@minomarkt/shared/values/requests';

export const NewsletterSignup = model
    .define('newsletter_signup', {
        id: model.id({ prefix: 'signup' }).primaryKey(),
        request_id: model.text().nullable(),
        contact: model.text().nullable(),
        email_key: model.text(),
        list: model.text().nullable(),
        state: model.enum(SignupState).default(SignupState.Pending),
        attempts: model.number().default(0),
        next_attempt_at: model.dateTime().nullable(),
        last_answer: model.text().nullable(),
        consent_text: model.text().nullable(),
        consent_at: model.dateTime().nullable(),
        old_id: model.text().nullable(),
    })
    .indexes([
        { on: ['request_id'] },
        { on: ['email_key'] },
        { on: ['state', 'next_attempt_at'] },
        { on: ['old_id'], unique: true, where: 'old_id IS NOT NULL' },
    ]);
