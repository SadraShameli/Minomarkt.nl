import { model } from '@medusajs/framework/utils';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';

export const CustomerProfile = model
    .define('customer_profile', {
        id: model.id({ prefix: 'cusprof' }).primaryKey(),
        customer_id: model.text().unique(),
        display_name: model.text().nullable(),
        confirmed_email: model.text().nullable(),
        sessions_valid_after: model.dateTime().nullable(),
        last_sign_in_at: model.dateTime().nullable(),
        allergens: model.array().nullable(),
        allergens_consent_at: model.dateTime().nullable(),
        allergens_consent_text: model.text().nullable(),
        preferred_pickup_time: model.text().nullable(),
        newsletter_consent: model.boolean().default(false),
        newsletter_consent_text: model.text().nullable(),
        newsletter_consent_at: model.dateTime().nullable(),
        refused_measuring: model.boolean().default(false),
        language: model.text().default(DEFAULT_LOCALE),
    })
    .indexes([{ on: ['confirmed_email'] }, { on: ['updated_at'] }]);
