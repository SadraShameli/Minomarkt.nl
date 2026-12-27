import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

import { STAFF_ACTIONS } from '~/modules/staff/access/actions';

describe('STAFF_ACTIONS', () => {
    it.each([
        StaffAction.PersonView,
        StaffAction.PersonExport,
        StaffAction.PersonErase,
        StaffAction.CustomerCorrect,
        StaffAction.OrderCorrectStep,
    ])('marks %s as personal data', (action) => {
        expect(STAFF_ACTIONS[action].personalData).toBe(true);
    });
});
