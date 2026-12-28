import { describe, expect, it } from 'vitest';

import {
    dueTurn,
    isTriedAgain,
    nextTurn,
    scheduleOf,
    turnByHand,
} from '~/lib/jobs/dutch-clock';

function quartersOf(from: string, hours: number): Date[] {
    const start = new Date(from).getTime();
    return Array.from(
        { length: hours * 4 },
        (_, index) => new Date(start + index * 15 * 60_000),
    );
}

function turnsIn(times: string, moments: readonly Date[]): Set<string> {
    return new Set(
        moments
            .map((moment) => dueTurn(times, moment))
            .filter((turn) => turn !== null),
    );
}

describe('the schedule', () => {
    it('asks a daily job every 15 minutes', () => {
        expect(scheduleOf('09:00')).toBe('*/15 * * * *');
    });

    it('leaves another job as it is', () => {
        expect(scheduleOf('*/5 * * * *')).toBe('*/5 * * * *');
    });
});

describe('a daily job', () => {
    it.each([
        ['in winter', '2027-01-09T08:00:00.000Z', '2027-01-09'],
        ['in summer', '2027-07-09T07:00:00.000Z', '2027-07-09'],
        [
            'on the day summer time starts',
            '2027-03-28T07:00:00.000Z',
            '2027-03-28',
        ],
        [
            'on the day winter time starts',
            '2027-10-31T08:00:00.000Z',
            '2027-10-31',
        ],
    ])('is due at 09:00 Dutch time %s', (_name, moment, turn) => {
        expect(dueTurn('09:00', new Date(moment))).toBe(turn);
        const before = new Date(new Date(moment).getTime() - 1);
        expect(dueTurn('09:00', before)).toBeNull();
    });

    it.each([
        ['2027-01-09T08:40:00.000Z', '2027-01-09'],
        ['2027-01-09T09:00:00.000Z', '2027-01-09'],
        ['2027-01-09T09:00:04.200Z', '2027-01-09'],
        ['2027-01-09T09:01:00.000Z', null],
        ['2027-01-09T09:15:00.000Z', null],
    ])('that was missed answers at %s with %s', (moment, turn) => {
        expect(dueTurn('09:00', new Date(moment))).toBe(turn);
    });

    it('keeps the turn of its own day after midnight', () => {
        const moment = new Date('2027-01-09T23:15:00.000Z');
        expect(dueTurn('23:30', moment)).toBe('2027-01-09');
    });

    it.each(['02:00', '02:30', '03:00', '04:00'])(
        'at %s has one turn on each day of a clock change',
        (time) => {
            const spring = quartersOf('2027-03-27T23:00:00.000Z', 23);
            const autumn = quartersOf('2027-10-30T22:00:00.000Z', 25);
            expect([...turnsIn(time, spring)]).toEqual(['2027-03-28']);
            expect([...turnsIn(time, autumn)]).toEqual(['2027-10-31']);
        },
    );
});

describe('a daily job that failed', () => {
    it.each([
        ['at once', '2027-01-09T08:00:02.000Z', true],
        ['after minutes of work', '2027-01-09T08:51:00.000Z', true],
        ['in its last quarter', '2027-01-09T09:00:02.000Z', false],
        ['by hand, hours later', '2027-01-09T14:00:00.000Z', false],
    ])('%s is tried again: %s %s', (_name, failedAt, isAgain) => {
        expect(isTriedAgain('09:00', '2027-01-09', new Date(failedAt))).toBe(
            isAgain,
        );
    });

    it('is tried again after midnight', () => {
        const failedAt = new Date('2027-01-09T22:50:00.000Z');
        expect(isTriedAgain('23:30', '2027-01-09', failedAt)).toBe(true);
    });
});

describe('a job that runs every few minutes', () => {
    it('has one turn per minute, also in the hour that comes twice', () => {
        const first = new Date('2027-10-31T00:30:10.000Z');
        const second = new Date('2027-10-31T01:30:10.000Z');
        expect(dueTurn('*/5 * * * *', first)).toBe('2027-10-31T00:30Z');
        expect(dueTurn('*/5 * * * *', second)).toBe('2027-10-31T01:30Z');
    });
});

describe('the next turn', () => {
    it.each([
        ['09:00', '2027-01-09T07:59:59.000Z', '2027-01-09T08:00:00.000Z'],
        ['09:00', '2027-01-09T08:00:00.000Z', '2027-01-10T08:00:00.000Z'],
        ['09:00', '2027-03-27T12:00:00.000Z', '2027-03-28T07:00:00.000Z'],
        ['* * * * *', '2027-01-09T14:00:10.000Z', '2027-01-09T14:01:00.000Z'],
        [
            '*/15 * * * *',
            '2027-01-09T14:45:00.000Z',
            '2027-01-09T15:00:00.000Z',
        ],
        ['0 * * * *', '2027-01-09T14:00:30.000Z', '2027-01-09T15:00:00.000Z'],
        ['0 3 * * *', '2027-01-09T03:00:00.000Z', '2027-01-10T03:00:00.000Z'],
        ['0 3 * * 1', '2027-01-09T03:00:00.000Z', '2027-01-11T03:00:00.000Z'],
    ])('of %s after %s is %s', (times, now, next) => {
        expect(nextTurn(times, new Date(now)).toISOString()).toBe(next);
    });
});

describe('a turn by hand', () => {
    it('is the turn of today, also hours late', () => {
        const moment = new Date('2027-01-09T14:00:00.000Z');
        expect(turnByHand('03:00', moment)).toBe('2027-01-09');
        expect(turnByHand('* * * * *', moment)).toBe('2027-01-09T14:00Z');
    });
});
