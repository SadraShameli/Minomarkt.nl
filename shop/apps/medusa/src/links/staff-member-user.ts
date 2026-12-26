import { defineLink } from '@medusajs/framework/utils';
import UserModule from '@medusajs/medusa/user';

import StaffModule from '../modules/staff/index.ts';

defineLink(
    {
        linkable: StaffModule.linkable.staffMember,
        field: 'user_id',
    },
    {
        linkable: UserModule.linkable.user,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: UserModule.linkable.user,
        field: 'id',
    },
    {
        ...StaffModule.linkable.staffMember.id,
        primaryKey: 'user_id',
    },
    { readOnly: true },
);
