import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { fall, lift, moveParts } from './parts';

export const house: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(svg, [2, 3], fall(60), {
            delay: delay + 150,
            duration: 650,
            easing: Easing.Spring,
        }),
        ...moveParts(svg, [6, 7], [{ opacity: 0.15 }, { opacity: 1 }], {
            delay: delay + 800,
            duration: 500,
            easing: 'steps(2)',
        }),
        ...moveParts(svg, [4, 5], [{ transform: 'scaleX(0.2)' }], {
            delay: delay + 600,
            origin: '0 50%',
        }),
    ],
    hover: (svg) => [
        ...moveParts(svg, [2, 3], lift(0, -14), {
            duration: 1000,
            easing: 'linear',
        }),
        ...moveParts(
            svg,
            [6, 7],
            [1, 0.25, 1, 0.4, 1].map((opacity) => ({ opacity })),
            { delay: 250, duration: 900, easing: 'linear' },
        ),
    ],
};
