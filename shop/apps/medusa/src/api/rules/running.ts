import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const running: PartRules = {
    rules: [
        {
            address: '/internal/check',
            method: Method.Get,
            role: Access.Site,
        },
    ],
};
