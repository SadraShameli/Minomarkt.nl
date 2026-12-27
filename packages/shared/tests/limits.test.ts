import { expect, it } from 'vitest';

import { LimitName, LimitPlace, LIMITS } from '../src/limits.ts';

it('has every limit once, with a number and a period', () => {
    expect(Object.keys(LIMITS).toSorted()).toEqual(
        Object.values(LimitName).toSorted(),
    );
    for (const { number, seconds } of Object.values(LIMITS)) {
        expect(number).toBeGreaterThan(0);
        expect(seconds).toBeGreaterThan(0);
    }
});

it('counts 33 limits by address', () => {
    const byAddress = Object.values(LIMITS).filter(({ places }) =>
        places.includes(LimitPlace.Address),
    );
    expect(byAddress).toHaveLength(33);
});
