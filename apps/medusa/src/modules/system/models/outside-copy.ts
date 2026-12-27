import { model } from '@medusajs/framework/utils';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';

export const OutsideCopy = model
    .define('outside_copy', {
        id: model.id({ prefix: 'outcopy' }).primaryKey(),
        service: model.enum(OutsideCopyService),
        subject: model.text(),
        fingerprint: model.text().nullable(),
        sent_at: model.dateTime().nullable(),
        attempts: model.number().default(0),
        next_attempt_at: model.dateTime().nullable(),
        failing_since: model.dateTime().nullable(),
        lease_until: model.dateTime().nullable(),
        asked_again: model.boolean().default(false),
        error: model.text().nullable(),
    })
    .indexes([
        { on: ['service', 'subject'], unique: true },
        { on: ['service', 'next_attempt_at'] },
        {
            on: ['service', 'lease_until'],
            where: 'lease_until IS NOT NULL',
        },
    ]);
