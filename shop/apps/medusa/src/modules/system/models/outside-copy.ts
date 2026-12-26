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
        error: model.text().nullable(),
    })
    .indexes([
        { on: ['service', 'subject'], unique: true },
        { on: ['service', 'next_attempt_at'] },
    ]);
