import { describe, expect, it } from 'vitest';

import { startTimes, stepsBetween } from '../src/pickup-steps.ts';

describe('the times of a day', () => {
    it('count from the opening time and leave out what does not fit', () => {
        const times = startTimes({ closes: '20:40', opens: '12:00' }, 15);
        expect(times[0]).toBe('12:00');
        expect(times.at(-1)).toBe('20:15');
    });

    it.each([
        ['12:10', '13:00', ['12:10', '12:25', '12:40']],
        ['12:00', '12:15', ['12:00']],
        ['12:00', '12:14', []],
        ['12:00', '11:00', []],
    ])('from %s to %s', (opens, closes, times) => {
        expect(startTimes({ closes, opens }, 15)).toEqual(times);
    });

    it('are the same steps in any unit', () => {
        expect(stepsBetween(0, 90, 30)).toEqual([0, 30, 60]);
    });
});
