import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, drawLine, fall, lift, moveParts } from './parts';

export const calendar: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(svg, [2], fall(40), {
            delay: delay + 100,
            duration: 500,
            easing: Easing.Spring,
        }),
        ...moveParts(svg, [3], [{ opacity: 0 }], {
            delay: delay + 250,
            duration: 400,
        }),
        ...moveParts(svg, [4], [{ transform: 'scale(0)' }], {
            delay: delay + 500,
            duration: 450,
            easing: Easing.Spring,
            origin: CENTRE,
        }),
        ...drawLine(svg, 5, { delay: delay + 800, duration: 350 }),
    ],
    hover: (svg) => [
        ...moveParts(svg, [2], lift(0, -8), {
            duration: 800,
            easing: 'linear',
        }),
        ...moveParts(svg, [4, 5], lift(0, -14), {
            delay: 120,
            duration: 850,
            easing: 'linear',
        }),
    ],
};
