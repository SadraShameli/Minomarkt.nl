import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, moveParts } from './parts';

const FIRST_BUBBLE = 0;
const LINES = 1;
const SECOND_BUBBLE = 2;
const DOTS = [3, 4, 5];

const GROW: Keyframe[] = [
    { opacity: 0, transform: 'scale(0.4)' },
    { offset: 0.4, opacity: 1 },
    { opacity: 1, transform: 'none' },
];

export const chat: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(svg, [FIRST_BUBBLE], GROW, {
            delay: delay + 100,
            easing: Easing.Spring,
            origin: '23% 100%',
        }),
        ...moveParts(svg, [LINES], [{ opacity: 0 }], {
            delay: delay + 350,
            duration: 350,
        }),
        ...moveParts(svg, [SECOND_BUBBLE], GROW, {
            delay: delay + 600,
            easing: Easing.Spring,
            origin: '77% 100%',
        }),
        ...DOTS.flatMap((dot, order) =>
            moveParts(svg, [dot], GROW, {
                delay: delay + 950 + order * 130,
                duration: 400,
                easing: Easing.Spring,
                origin: CENTRE,
            }),
        ),
    ],
    hover: (svg) =>
        DOTS.flatMap((dot, order) =>
            moveParts(
                svg,
                [dot],
                [
                    { easing: 'ease-out', translate: '0 0' },
                    { easing: 'ease-in', offset: 0.4, translate: '0 -13px' },
                    { easing: 'ease-out', offset: 0.75, translate: '0 0' },
                    { easing: 'ease-in', offset: 0.88, translate: '0 -3px' },
                    { translate: '0 0' },
                ],
                { delay: order * 150, duration: 650, easing: 'linear' },
            ),
        ),
};
