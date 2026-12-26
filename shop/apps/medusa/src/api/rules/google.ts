import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const google: PartRules = {
    rules: [
        {
            action: StaffAction.GoogleConnect,
            address: '/admin/shop/google/connect',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.GoogleConnect,
            address: '/admin/shop/google/connect',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.GoogleConnect,
            address: '/admin/shop/google/callback',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.GoogleConnect,
            address: '/admin/shop/google/menu',
            method: Method.Get,
            role: Access.Owner,
        },
    ],
};
