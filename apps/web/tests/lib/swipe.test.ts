import { expect, it } from 'vitest';

import { isSwiped } from '~/lib/swipe';

it.each([
    [90, 0, true],
    [-90, 0, true],
    [30, 0, false],
    [30, 500, true],
    [30, -500, false],
])('swiped %i pixels at %i: %s', (distance, speed, isGone) => {
    const move = {
        offset: { x: distance, y: 0 },
        velocity: { x: speed, y: 0 },
    };
    expect(isSwiped(move, 400)).toBe(isGone);
});
