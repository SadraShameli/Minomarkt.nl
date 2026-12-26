import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const requests: PartRules = {
    rules: [
        {
            address: '/store/shop/requests/challenge',
            limit: [LimitName.FormStart],
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/requests/start',
            limit: [LimitName.FormStart],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
