import { model } from '@medusajs/framework/utils';

import { StaffMember } from './staff-member';

export const StaffAccount = model.define('staff_account', {
    id: model.id({ prefix: 'staffacc' }).primaryKey(),
    staff_member: model.belongsTo(() => StaffMember, {
        mappedBy: 'accounts',
    }),
    telegram_user_id: model.text().unique(),
});
