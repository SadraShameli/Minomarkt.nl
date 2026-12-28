import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { addDays, addMinutes, dayOf, momentOf, timeOf } from '../src/dates.ts';

const zoneBefore = process.env.TZ;

describe.each(['UTC', 'Europe/Amsterdam', 'America/New_York'])(
    'dates on a computer in %s',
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

        it.each([
            ['2027-01-09T22:59:00.000Z', '2027-01-09', '23:59'],
            ['2027-01-09T23:00:00.000Z', '2027-01-10', '00:00'],
            ['2027-07-09T21:59:00.000Z', '2027-07-09', '23:59'],
            ['2027-07-09T22:00:00.000Z', '2027-07-10', '00:00'],
            ['2027-03-14T01:30:00.000Z', '2027-03-14', '02:30'],
        ])('reads %s as %s at %s and back', (iso, day, time) => {
            const moment = new Date(iso);
            expect(dayOf(moment)).toBe(day);
            expect(timeOf(moment)).toBe(time);
            expect(momentOf(day, time).toISOString()).toBe(iso);
        });

        it.each([
            ['01:59', '2027-03-28T00:59:00.000Z'],
            ['03:00', '2027-03-28T01:00:00.000Z'],
            ['12:00', '2027-03-28T10:00:00.000Z'],
        ])('knows %s on the day summer time starts', (time, iso) => {
            expect(momentOf('2027-03-28', time).toISOString()).toBe(iso);
        });

        it('moves the hour that does not exist one hour on', () => {
            const moment = momentOf('2027-03-28', '02:30');
            expect(moment.toISOString()).toBe('2027-03-28T01:30:00.000Z');
            expect(timeOf(moment)).toBe('03:30');
        });

        it.each([
            ['01:59', '2027-10-30T23:59:00.000Z'],
            ['03:00', '2027-10-31T02:00:00.000Z'],
            ['12:00', '2027-10-31T11:00:00.000Z'],
        ])('knows %s on the day winter time starts', (time, iso) => {
            expect(momentOf('2027-10-31', time).toISOString()).toBe(iso);
        });

        it('takes the first of the hour that comes twice', () => {
            const first = momentOf('2027-10-31', '02:30');
            expect(first.toISOString()).toBe('2027-10-31T00:30:00.000Z');
            const second = addMinutes(first, 60);
            expect(timeOf(second)).toBe('02:30');
            expect(dayOf(second)).toBe('2027-10-31');
        });

        it('adds real minutes over a clock change', () => {
            const spring = addMinutes(momentOf('2027-03-28', '01:45'), 30);
            expect(timeOf(spring)).toBe('03:15');
            const autumn = addMinutes(momentOf('2027-10-31', '02:45'), 30);
            expect(timeOf(autumn)).toBe('02:15');
        });

        it.each([
            ['2027-03-27', 1, '2027-03-28'],
            ['2027-03-28', 1, '2027-03-29'],
            ['2027-10-30', 1, '2027-10-31'],
            ['2027-10-31', 1, '2027-11-01'],
            ['2027-11-01', -1, '2027-10-31'],
            ['2028-02-28', 1, '2028-02-29'],
            ['2027-12-31', 7, '2028-01-07'],
        ])('counts from %s by %i days to %s', (day, days, expected) => {
            expect(addDays(day, days)).toBe(expected);
        });

        it('refuses a day that does not exist', () => {
            expect(() => addDays('2027-02-30', 1)).toThrow(RangeError);
            expect(() => dayOf(new Date('never'))).toThrow(RangeError);
            expect(() => momentOf('2027-02-30', '12:00')).toThrow(RangeError);
        });
    },
);
