import { expect, it } from 'vitest';

import { comingOpening } from '~/modules/system/settings/coming-opening';

const MOMENT = '2027-01-10T11:00:00.000Z';

it.each([
    ['2027-01-10T10:59:59.000Z', MOMENT],
    [MOMENT, null],
    ['2027-01-10T14:00:00.000Z', null],
])('at %s the coming opening is %s', (now, coming) => {
    expect(comingOpening({ reopensAt: MOMENT }, new Date(now))).toBe(coming);
});

it('is none when the owner gave no moment', () => {
    expect(comingOpening({ reopensAt: null })).toBeNull();
});
