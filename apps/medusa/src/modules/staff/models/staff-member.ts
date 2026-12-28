import { model } from '@medusajs/framework/utils';
import { Role } from '@minomarkt/shared/values/people';

import { StaffAccount } from './staff-account';

export const StaffMember = model
    .define('staff_member', {
        id: model.id({ prefix: 'staff' }).primaryKey(),
        user_id: model.text().nullable(),
        email: model.text(),
        asked_email: model.text().nullable(),
        role: model.enum(Role),
        name: model.text(),
        on: model.boolean().default(true),
        sessions_valid_after: model.dateTime().nullable(),
        last_sign_in_at: model.dateTime().nullable(),
        removed_at: model.dateTime().nullable(),
        accounts: model.hasMany(() => StaffAccount, {
            mappedBy: 'staff_member',
        }),
    })
    .indexes([
        { on: ['user_id'], unique: true, where: 'user_id IS NOT NULL' },
        { on: ['email'] },
    ]);
