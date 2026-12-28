import { expect, it } from 'vitest';

import { LimitName, LIMITS } from '../src/limits.ts';

it('has every limit once, with a number and a period', () => {
    expect(Object.keys(LIMITS).toSorted()).toEqual(
        Object.values(LimitName).toSorted(),
    );
    for (const { number, seconds } of Object.values(LIMITS)) {
        expect(number).toBeGreaterThan(0);
        expect(seconds).toBeGreaterThan(0);
    }
});
