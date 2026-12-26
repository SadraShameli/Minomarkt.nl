import { momentOf } from '@minomarkt/shared/dates';
import { HoursSettings } from '@minomarkt/shared/settings/hours';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { PickupTimeState, Weekday } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
    judgeTime,
    offerDays,
    type Situation,
    TimeRule,
} from '../../../src/modules/pickup/times.ts';

const SATURDAY = '2027-01-09';
const SUNDAY = '2027-01-10';
const SUMMER_STARTS = '2027-03-28';
const WINTER_STARTS = '2027-10-31';

const zoneBefore = process.env.TZ;

function hoursOf(
    opens: string,
    closes: string,
    closedOn: Weekday[] = [],
): HoursSettings {
    return HoursSettings.parse({
        groups: [
            {
                name: 'Winkel',
                isPickup: false,
                days: Object.values(Weekday).map((day) => ({
                    day,
                    closed: false,
                    opens: '06:00',
                    closes: '23:00',
                })),
            },
            {
                name: 'Afhalen',
                isPickup: true,
                days: Object.values(Weekday).map((day) => ({
                    day,
                    closed: closedOn.includes(day),
                    opens,
                    closes,
                })),
            },
        ],
    });
}

function situation(changes: Partial<Situation> = {}): Situation {
    return {
        now: momentOf(SATURDAY, '09:00'),
        pickup: PickupSettings.parse({
            slotMinutes: 30,
            leadMinutes: 60,
            ordersPerSlot: 2,
        }),
        hours: hoursOf('12:00', '14:00'),
        otherDays: [],
        bookings: [],
        ...changes,
    };
}

function startsOn(day: string, changes: Partial<Situation> = {}): string[] {
    return offerDays(situation(changes), day).flatMap(({ times }) =>
        times.map(({ start }) => start),
    );
}

function booked(day: string, start: string, end: string) {
    return { startsAt: momentOf(day, start), endsAt: momentOf(day, end) };
}

describe.each(['UTC', 'Europe/Amsterdam', 'America/New_York'])(
    'pickup times on a computer in %s',
    (zone) => {
        beforeEach(() => {
            process.env.TZ = zone;
        });

        afterEach(() => {
            if (zoneBefore === undefined) {
                delete process.env.TZ;
            } else {
                process.env.TZ = zoneBefore;
            }
        });

        it('offers as many days as the setting, today included', () => {
            const days = offerDays(situation(), null).map(({ day }) => day);
            expect(days).toEqual([
                '2027-01-09',
                '2027-01-10',
                '2027-01-11',
                '2027-01-12',
                '2027-01-13',
                '2027-01-14',
                '2027-01-15',
            ]);
        });

        it('starts a new day at midnight in the shop', () => {
            const now = momentOf(SUNDAY, '00:00');
            expect(offerDays(situation({ now }), null)[0]?.day).toBe(SUNDAY);
        });

        it('takes the hours of the weekday of pickup', () => {
            const hours = hoursOf('12:00', '13:00', [Weekday.Saturday]);
            expect(startsOn(SATURDAY, { hours })).toEqual([]);
            expect(startsOn(SUNDAY, { hours })).toEqual(['12:00', '12:30']);
        });

        it.each([
            ['2027-01-09T09:30:00.000Z', '12:00'],
            ['2027-01-09T10:00:00.000Z', '12:00'],
            ['2027-01-09T10:00:00.999Z', '12:00'],
            ['2027-01-09T10:00:01.000Z', '12:30'],
            ['2027-01-09T10:30:00.000Z', '12:30'],
            ['2027-01-09T10:31:00.000Z', '13:00'],
        ])('rounds the time to prepare at %s up to %s', (now, first) => {
            expect(startsOn(SATURDAY, { now: new Date(now) })[0]).toBe(first);
        });

        it('never offers a time that starts now', () => {
            const pickup = PickupSettings.parse({
                slotMinutes: 30,
                leadMinutes: 0,
            });
            const now = momentOf(SATURDAY, '12:30');
            expect(startsOn(SATURDAY, { now, pickup })).toEqual([
                '13:00',
                '13:30',
            ]);
        });

        it('leaves out a last time that does not fit', () => {
            const hours = hoursOf('12:00', '13:15');
            expect(startsOn(SATURDAY, { hours })).toEqual(['12:00', '12:30']);
        });

        it('leaves out a day without times', () => {
            const now = momentOf(SATURDAY, '13:00');
            expect(offerDays(situation({ now }), null)[0]?.day).toBe(SUNDAY);
        });

        it('uses other hours, a closed day and an opened day', () => {
            const day = { closed: false, opens: '17:00', closes: '18:00' };
            expect(
                startsOn(SATURDAY, { otherDays: [{ day: SATURDAY, ...day }] }),
            ).toEqual(['17:00', '17:30']);
            expect(
                startsOn(SATURDAY, {
                    otherDays: [{ ...day, day: SATURDAY, closed: true }],
                }),
            ).toEqual([]);
            expect(
                startsOn(SATURDAY, {
                    hours: hoursOf('12:00', '14:00', [Weekday.Saturday]),
                    otherDays: [{ day: SATURDAY, ...day }],
                }),
            ).toEqual(['17:00', '17:30']);
        });

        it('closes another day that has no hours', () => {
            const day = { closed: false, opens: null, closes: null };
            expect(
                startsOn(SATURDAY, { otherDays: [{ day: SATURDAY, ...day }] }),
            ).toEqual([]);
        });

        it('offers only the preorder day, also far ahead', () => {
            const days = offerDays(situation(), '2027-02-20');
            expect(days.map(({ day }) => day)).toEqual(['2027-02-20']);
            expect(offerDays(situation(), '2027-01-08')).toEqual([]);
        });

        it('keeps a full time in the list', () => {
            const [day] = offerDays(
                situation({
                    bookings: [
                        booked(SATURDAY, '12:15', '12:45'),
                        booked(SATURDAY, '12:30', '13:00'),
                    ],
                }),
                SATURDAY,
            );
            expect(
                day?.times.map(({ start, state, taken, maximum }) => [
                    start,
                    state,
                    taken,
                    maximum,
                ]),
            ).toEqual([
                ['12:00', PickupTimeState.Free, 1, 2],
                ['12:30', PickupTimeState.Full, 2, 2],
                ['13:00', PickupTimeState.Free, 0, 2],
                ['13:30', PickupTimeState.Free, 0, 2],
            ]);
        });

        it('keeps the clock of the shop on both clock changes', () => {
            const [spring] = offerDays(situation(), SUMMER_STARTS);
            const [autumn] = offerDays(situation(), WINTER_STARTS);
            expect(spring?.times[0]?.start).toBe('12:00');
            expect(spring?.times[0]?.startsAt.toISOString()).toBe(
                '2027-03-28T10:00:00.000Z',
            );
            expect(autumn?.times[0]?.start).toBe('12:00');
            expect(autumn?.times[0]?.startsAt.toISOString()).toBe(
                '2027-10-31T11:00:00.000Z',
            );
        });

        it('skips the hour that does not exist', () => {
            const hours = hoursOf('01:00', '04:00');
            expect(startsOn(SUMMER_STARTS, { hours })).toEqual([
                '01:00',
                '01:30',
                '03:00',
                '03:30',
            ]);
        });

        it('offers the hour that comes twice as different moments', () => {
            const hours = hoursOf('01:30', '03:30');
            const [day] = offerDays(situation({ hours }), WINTER_STARTS);
            expect(day?.times.map(({ start }) => start)).toEqual([
                '01:30',
                '02:00',
                '02:30',
                '02:00',
                '02:30',
                '03:00',
            ]);
            const moments = day?.times.map(({ startsAt }) =>
                startsAt.getTime(),
            );
            expect(new Set(moments).size).toBe(6);
        });

        it('gives the second of two equal times when the first is full', () => {
            const first = {
                startsAt: new Date('2027-10-31T00:00:00.000Z'),
                endsAt: new Date('2027-10-31T00:30:00.000Z'),
            };
            const judged = judgeTime(
                {
                    rule: TimeRule.Offered,
                    chosen: {
                        day: WINTER_STARTS,
                        start: '02:00',
                        end: '02:30',
                    },
                    onlyDay: WINTER_STARTS,
                },
                situation({
                    hours: hoursOf('01:30', '03:30'),
                    bookings: [first, first],
                }),
            );
            expect(judged).toEqual({
                startsAt: new Date('2027-10-31T01:00:00.000Z'),
                endsAt: new Date('2027-10-31T01:30:00.000Z'),
                isFull: false,
            });
        });

        it('measures the time to prepare in real minutes', () => {
            expect(
                startsOn(SUMMER_STARTS, {
                    now: momentOf(SUMMER_STARTS, '01:30'),
                    hours: hoursOf('01:00', '04:30'),
                }),
            ).toEqual(['03:30', '04:00']);
        });
    },
);

describe('judgeTime', () => {
    it('accepts only a time from the list', () => {
        const judge = (start: string, end: string, onlyDay: string | null) =>
            judgeTime(
                {
                    rule: TimeRule.Offered,
                    chosen: { day: SATURDAY, start, end },
                    onlyDay,
                },
                situation(),
            );
        expect(judge('12:30', '13:00', null)).toEqual({
            ...booked(SATURDAY, '12:30', '13:00'),
            isFull: false,
        });
        expect(judge('12:15', '12:45', null)).toBeNull();
        expect(judge('12:30', '13:30', null)).toBeNull();
        expect(judge('12:30', '13:00', SUNDAY)).toBeNull();
    });

    it('lets a delay stand between two times, inside the hours', () => {
        const judge = (start: string, end: string, now: string) =>
            judgeTime(
                { rule: TimeRule.Later, ...booked(SATURDAY, start, end) },
                situation({ now: momentOf(SATURDAY, now) }),
            );
        expect(judge('12:15', '12:45', '12:14')?.isFull).toBe(false);
        expect(judge('12:15', '12:45', '12:15')).toBeNull();
        expect(judge('13:30', '14:00', '12:00')).not.toBeNull();
        expect(judge('13:45', '14:15', '12:00')).toBeNull();
        expect(judge('11:45', '12:15', '09:00')).toBeNull();
    });

    it('asks the time to prepare for paying again', () => {
        const judge = (now: string) =>
            judgeTime(
                {
                    rule: TimeRule.Payable,
                    ...booked(SATURDAY, '12:15', '12:45'),
                },
                situation({ now: momentOf(SATURDAY, now) }),
            );
        expect(judge('11:15')).not.toBeNull();
        expect(judge('11:16')).toBeNull();
    });

    it('accepts any time for a late payment and says when it is full', () => {
        const time = booked(SATURDAY, '12:00', '12:30');
        const judged = judgeTime(
            { rule: TimeRule.Any, ...time },
            situation({
                now: momentOf(SUNDAY, '12:00'),
                bookings: [time, time],
            }),
        );
        expect(judged).toEqual({ ...time, isFull: true });
    });
});
