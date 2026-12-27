import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { FLOOR, lift, moveParts, riseWhole, sway } from './parts';

const SHACKLE = 'shackle';
const KEYHOLE = 'keyhole';
const KEYHOLE_CENTRE = '74px 122px';

export const lock: Movement = {
    enter: (drawing, delay) => [
        ...riseWhole(drawing, delay),
        ...moveParts(
            drawing,
            KEYHOLE,
            [{ transform: 'rotate(90deg)' }, { transform: 'rotate(0deg)' }],
            {
                box: 'view-box',
                delay: delay + 500,
                duration: 420,
                easing: Easing.Spring,
                origin: KEYHOLE_CENTRE,
            },
        ),
    ],
    hover: (drawing) => [
        ...sway(drawing, [-4, 4, -2], { duration: 1000, origin: FLOOR }),
        ...moveParts(drawing, SHACKLE, lift(0, -9), {
            duration: 1000,
            easing: 'linear',
        }),
    ],
    parts: [SHACKLE, KEYHOLE],
};
