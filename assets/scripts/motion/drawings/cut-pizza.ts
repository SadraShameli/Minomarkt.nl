import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, lift, moveParts, moveWhole, sway } from './parts';

const SLICE = 14;

export const cutPizza: Drawing = {
    enter: (svg, delay) => [
        ...moveWhole(svg, [{ transform: 'rotate(-70deg) scale(0.8)' }], {
            delay,
            duration: 900,
            origin: CENTRE,
        }),
        ...moveParts(svg, [SLICE], [{ translate: '-9px 9px' }], {
            delay: delay + 600,
            duration: 600,
            easing: Easing.Spring,
        }),
    ],
    hover: (svg) => [
        ...sway(svg, [-7, 4], { duration: 1000 }),
        ...moveParts(svg, [SLICE], lift(9, -9), {
            duration: 1000,
            easing: 'linear',
        }),
    ],
};
