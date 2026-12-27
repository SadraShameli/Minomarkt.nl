import { addMinutes } from '@minomarkt/shared/dates';
import { expect, it } from 'vitest';

import { atMoment } from '~/start-data/clock';

const RealDate = Date;
const LONG_AGO = new Date('2020-02-03T10:00:00.000Z');
const SECOND = 1000;

it('gives the moment during the work, and lets time go on', async () => {
    const { made, now } = await atMoment(LONG_AGO, async () => {
        const date = new Date();
        return { made: date.getTime(), now: Date.now() };
    });

    expect(made).toBeGreaterThanOrEqual(LONG_AGO.getTime());
    expect(made).toBeLessThan(LONG_AGO.getTime() + SECOND);
    expect(now).toBeGreaterThanOrEqual(made);
});

it('leaves written dates alone and makes real dates', async () => {
    const outside = new Date();
    await atMoment(LONG_AGO, async () => {
        expect(new Date('2026-01-02T00:00:00.000Z').toISOString()).toBe(
            '2026-01-02T00:00:00.000Z',
        );
        expect(outside instanceof Date).toBe(true);
        expect(new Date() instanceof RealDate).toBe(true);
        expect(addMinutes(LONG_AGO, 1).getTime()).toBe(
            LONG_AGO.getTime() + 60 * SECOND,
        );
    });
});

it('puts the clock back, also after an error', async () => {
    await expect(
        atMoment(LONG_AGO, () => Promise.reject(new Error('invented'))),
    ).rejects.toThrow('invented');

    expect(Date).toBe(RealDate);
});
