import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { FLOOR, lift, moveParts, riseWhole, sway } from './parts';

const SHACKLE = 0;
const KEYHOLE = [4, 5];
const KEYHOLE_CENTRE = '74px 122px';

export const lock: Drawing = {
    enter: (svg, delay) => [
        ...riseWhole(svg, delay),
        ...moveParts(
            svg,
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
    hover: (svg) => [
        ...sway(svg, [-4, 4, -2], { duration: 1000, origin: FLOOR }),
        ...moveParts(svg, [SHACKLE], lift(0, -9), {
            duration: 1000,
            easing: 'linear',
        }),
    ],
};
