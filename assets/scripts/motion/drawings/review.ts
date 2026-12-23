import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, moveParts, moveWhole, sway } from './parts';

const MARK = 2;
const TAIL = '25% 97%';

export const review: Drawing = {
    enter: (svg, delay) => [
        ...moveWhole(svg, [{ opacity: 0, transform: 'scale(0.4)' }], {
            delay,
            duration: 650,
            easing: Easing.Spring,
            origin: TAIL,
        }),
        ...moveParts(svg, [MARK], [{ opacity: 0, scale: 0 }], {
            delay: delay + 350,
            duration: 500,
            easing: Easing.Spring,
            origin: CENTRE,
        }),
    ],
    hover: (svg) => sway(svg, [-8, 7, -3], { duration: 1000, origin: TAIL }),
};
