import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, lift, moveParts, moveWhole, sway } from './parts';

const SLICE = 'slice';

export const cutPizza: Movement = {
    enter: (drawing, delay) => [
        ...moveWhole(drawing, [{ transform: 'rotate(-70deg) scale(0.8)' }], {
            delay,
            duration: 900,
            origin: CENTRE,
        }),
        ...moveParts(drawing, SLICE, [{ translate: '-9px 9px' }], {
            delay: delay + 600,
            duration: 600,
            easing: Easing.Spring,
        }),
    ],
    hover: (drawing) => [
        ...sway(drawing, [-7, 4], { duration: 1000 }),
        ...moveParts(drawing, SLICE, lift(9, -9), {
            duration: 1000,
            easing: 'linear',
        }),
    ],
    parts: [SLICE],
};
