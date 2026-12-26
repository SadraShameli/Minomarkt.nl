import { Role } from '@minomarkt/shared/values/people';

import { LIVE_ADDRESS } from '../../lib/live-change.ts';
import { Method } from './types.ts';
import type { PartRules } from './types.ts';

export const live: PartRules = {
    rules: [
        { address: LIVE_ADDRESS, method: Method.Get, role: Role.Staff },
    ],
};
