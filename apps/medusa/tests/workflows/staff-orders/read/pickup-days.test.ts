import { momentOf } from '@minomarkt/shared/dates';
import { HoursSettings } from '@minomarkt/shared/settings/hours';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    type DayFacts,
    dayForStaff,
    type DayRow,
} from '~/workflows/staff-orders/read/pickup-days';

const DAY = '2027-01-09';

function stored(values: Partial<DayRow>): DayRow {
    return {
        id: 'pickday_invented',
        day: DAY,
        closed: false,
        closed_at: null,
        opens: null,
        closes: null,
        reason: null,
        person: null,
        created_at: new Date(),
        updated_at: new Date(),
        deleted_at: null,
        ...values,
    };
}

function facts(values: Partial<DayFacts> = {}): DayFacts {
    return {
        hours: HoursSettings.parse({}),
        offered: [],
        people: new Map([['staff_sam', { id: 'staff_sam', name: 'Sam' }]]),
        stored: [],
        ...values,
    };
}

describe('dayForStaff', () => {
    it('gives a closed day its reason and person', () => {
        const row = stored({
            closed: true,
            person: 'staff_sam',
            reason: 'Vakantie',
        });
        expect(dayForStaff(DAY, facts({ stored: [row] }))).toMatchObject({
            closed: true,
            closing: { person: { name: 'Sam' }, reason: 'Vakantie' },
            opens: null,
            times: [],
        });
    });

    it('gives a day with other hours those hours', () => {
        const row = stored({ closes: '16:00', opens: '14:00' });
        expect(dayForStaff(DAY, facts({ stored: [row] }))).toMatchObject({
            closed: false,
            closes: '16:00',
            closing: null,
            opens: '14:00',
        });
    });

    it.each(['2027-03-28', '2027-10-31'])(
        'shows the places of each time on %s, when the clock changes',
        (day) => {
            const times = [
                {
                    start: '18:00',
                    end: '18:15',
                    startsAt: momentOf(day, '18:00'),
                    endsAt: momentOf(day, '18:15'),
                    state: PickupTimeState.Free,
                    taken: 2,
                    maximum: 5,
                },
            ];
            const offered = [{ day, opens: '12:00', closes: '21:00', times }];
            const [time] = dayForStaff(day, facts({ offered })).times;
            expect(time).toMatchObject({
                places: { maximum: 5, taken: 2 },
                start: '18:00',
                startsAt: momentOf(day, '18:00').toISOString(),
            });
        },
    );
});
