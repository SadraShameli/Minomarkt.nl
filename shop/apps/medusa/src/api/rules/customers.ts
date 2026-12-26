import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const customers: PartRules = {
    rules: [
        {
            action: StaffAction.PointsCorrect,
            address: '/admin/shop/customers/:id/points',
            method: Method.Post,
            role: Access.Owner,
        },
    ],
};
