import { describe, expect, it } from 'vitest';

import { faultsOf } from '../../../../../src/admin/components/settings/groups/pickup-days.tsx';

const TODAY = '2030-01-09';
const HOURS = {
    closed: false,
    closes: '18:00',
    day: TODAY,
    opens: '12:00',
    reason: '',
};

describe('a day with other hours', () => {
    it.each([
        [HOURS, []],
        [{ ...HOURS, day: '2030-01-08' }, ['day']],
        [{ ...HOURS, day: '' }, ['day']],
        [{ ...HOURS, closes: '11:00' }, ['closes']],
        [{ ...HOURS, opens: '' }, ['opens']],
        [{ ...HOURS, closed: true, closes: '', opens: '' }, []],
    ])('is checked before it is sent', (entry, faults) => {
        expect(faultsOf(entry, TODAY)).toEqual(faults);
    });
});
