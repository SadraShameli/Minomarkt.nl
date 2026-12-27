import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, moveParts, moveWhole, sway } from './parts';

const MARK = 'mark';
const TAIL = '25% 97%';

export const review: Movement = {
    enter: (drawing, delay) => [
        ...moveWhole(drawing, [{ opacity: 0, transform: 'scale(0.4)' }], {
            delay,
            duration: 650,
            easing: Easing.Spring,
            origin: TAIL,
        }),
        ...moveParts(drawing, MARK, [{ opacity: 0, scale: 0 }], {
            delay: delay + 350,
            duration: 500,
            easing: Easing.Spring,
            origin: CENTRE,
        }),
    ],
    hover: (drawing) =>
        sway(drawing, [-8, 7, -3], { duration: 1000, origin: TAIL }),
    parts: [MARK],
};
