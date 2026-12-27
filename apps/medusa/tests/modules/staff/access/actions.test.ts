import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

import {
    asksFirst,
    holdsPersonalData,
    roleFor,
} from '~/modules/staff/access/actions';

import { STAFF_TABLE } from './staff-table.ts';

describe('what staff may do', () => {
    it.each(Object.values(StaffAction))('%s', (action) => {
        const { isInTelegram: _, ...wanted } = STAFF_TABLE[action];
        expect({
            asksFirst: asksFirst(action),
            holdsPersonalData: holdsPersonalData(action),
            role: roleFor(action),
        }).toEqual(wanted);
    });
});
