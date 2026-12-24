import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { FLOOR, lift, moveParts, moveWhole, sway } from './parts';

const SHACKLE = 0;
const KEYHOLE = [4, 5];
const KEYHOLE_CENTRE = '74px 122px';

export const lock: Drawing = {
    enter: (svg, delay) => [
        ...moveWhole(
            svg,
            [
                { transform: 'translateY(-110px)' },
                {
                    easing: 'ease-out',
                    offset: 0.55,
                    transform: 'scale(1.09, 0.88)',
                },
                {
                    easing: 'ease-in',
                    offset: 0.75,
                    transform: 'translateY(-12px)',
                },
                { transform: 'none' },
            ],
            { delay, duration: 560, easing: 'ease-in', origin: FLOOR },
        ),
        ...moveParts(
            svg,
            [SHACKLE],
            [
                { translate: '0 -34px' },
                { easing: 'ease-in', offset: 0.84, translate: '0 -34px' },
                { translate: '0 0' },
            ],
            { delay, duration: 800, easing: 'linear' },
        ),
        ...moveWhole(
            svg,
            [
                { transform: 'none' },
                { offset: 0.35, transform: 'scale(1.05, 0.93)' },
                { transform: 'none' },
            ],
            {
                delay: delay + 795,
                duration: 260,
                easing: 'ease-out',
                fill: 'none',
                origin: FLOOR,
            },
        ),
        ...moveParts(
            svg,
            KEYHOLE,
            [{ transform: 'rotate(90deg)' }, { transform: 'rotate(0deg)' }],
            {
                box: 'view-box',
                delay: delay + 900,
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
