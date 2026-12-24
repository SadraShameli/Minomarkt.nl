import type { Drawing } from './drawing';

import { lift, moveParts } from './parts';

const TIMING = { duration: 1000, easing: 'linear' };

export const birthday: Drawing = {
    hover: (svg) => [
        ...moveParts(svg, [5, 6, 7], lift(0, -9), TIMING),
        ...moveParts(svg, [8, 9, 10, 11], lift(0, -22), TIMING),
    ],
};
