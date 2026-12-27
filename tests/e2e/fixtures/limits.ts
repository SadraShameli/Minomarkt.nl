import { createHmac } from 'node:crypto';

import type { LimitName } from '@minomarkt/shared/limits';

import { readSetting } from './settings.ts';

export function limitKeyOf(name: LimitName, visitor: string): string {
    return createHmac('sha256', readSetting('PERSON_KEY'))
        .update(`limit:${name}:${visitor}`)
        .digest('hex');
}
