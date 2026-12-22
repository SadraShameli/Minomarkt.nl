import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, drawLine, moveParts, sway } from './parts';

export const phone: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(svg, [2, 3, 4], [{ opacity: 0, translate: '-30px 0' }], {
            delay: delay + 150,
        }),
        ...moveParts(svg, [5, 6], [{ opacity: 0 }], {
            delay: delay + 400,
            duration: 400,
        }),
        ...drawLine(svg, 7, { delay: delay + 750, duration: 420 }),
        ...moveParts(
            svg,
            [8, 9],
            [
                { opacity: 0, transform: 'scale(0.6)' },
                { opacity: 1, transform: 'none' },
            ],
            {
                delay: delay + 950,
                duration: 500,
                easing: Easing.Spring,
                origin: CENTRE,
            },
        ),
    ],
    hover: (svg) =>
        sway(svg, [-8, 8, -7, 6, -4], { duration: 1100, origin: CENTRE }),
};
