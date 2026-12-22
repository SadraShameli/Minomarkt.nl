import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, lift, moveParts, sway } from './parts';

const BAND = [0, 1, 2];
const LEFT_CUP = [3, 4];
const RIGHT_CUP = [5, 6];
const LINES = 7;

const SNAP: Keyframe[] = [
    { opacity: 0, transform: 'scale(0.4)' },
    { offset: 0.4, opacity: 1 },
    { opacity: 1, transform: 'none' },
];

export const headset: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(svg, BAND, [{ opacity: 0, translate: '0 -34px' }], {
            delay: delay + 100,
        }),
        ...[LEFT_CUP, RIGHT_CUP].flatMap((cup, order) =>
            moveParts(svg, cup, SNAP, {
                delay: delay + 450 + order * 160,
                duration: 500,
                easing: Easing.Spring,
                origin: CENTRE,
            }),
        ),
        ...moveParts(svg, [LINES], [{ opacity: 0 }], {
            delay: delay + 950,
            duration: 350,
        }),
    ],
    hover: (svg) => [
        ...moveParts(svg, [...LEFT_CUP, ...RIGHT_CUP, LINES], lift(0, 9), {
            duration: 1000,
            easing: 'linear',
        }),
        ...sway(svg, [-5, 5, -3], { duration: 1000, origin: CENTRE }),
    ],
};
