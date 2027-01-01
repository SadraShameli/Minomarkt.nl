import { expect, it } from 'vitest';

import { isSideways } from '~/lib/swipe';

it.each([
    [4, 0, false],
    [-8, 3, false],
    [12, 20, false],
    [-12, 5, true],
    [9, 0, true],
])('takes a move of %i by %i as sideways: %s', (x, y, isPull) => {
    expect(isSideways({ x, y })).toBe(isPull);
});
