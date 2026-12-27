import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const search: PartRules = {
    rules: [
        {
            address: '/store/shop/search',
            limit: [LimitName.OwnSearch],
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/search/words',
            limit: [LimitName.OwnSearch],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
