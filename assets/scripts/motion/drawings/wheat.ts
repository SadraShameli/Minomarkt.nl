import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { FLOOR, moveParts, moveWhole, sway } from './parts';

export const wheat: Drawing = {
    enter: (svg, delay) => [
        ...moveWhole(
            svg,
            [{ transform: 'scaleY(0.2)' }, { transform: 'none' }],
            { delay, duration: 800, origin: FLOOR },
        ),
        ...moveParts(svg, [2], [{ transform: 'scale(0)' }], {
            delay: delay + 450,
            duration: 550,
            easing: Easing.Spring,
            origin: '100% 100%',
        }),
        ...moveParts(svg, [3], [{ transform: 'scale(0)' }], {
            delay: delay + 560,
            duration: 550,
            easing: Easing.Spring,
            origin: '0 100%',
        }),
    ],
    hover: (svg) => sway(svg, [-8, 7, -4], { duration: 1200, origin: FLOOR }),
};
