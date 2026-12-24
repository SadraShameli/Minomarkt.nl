import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, lift, moveParts } from './parts';

const FOOD = [7, 8, 9];

export const plate: Drawing = {
    enter: (svg, delay) => {
        const cutlery = { delay: delay + 100, duration: 700 };

        return [
            ...moveParts(
                svg,
                [0, 1],
                [{ opacity: 0, translate: '-46px 0' }],
                cutlery,
            ),
            ...moveParts(
                svg,
                [2, 3],
                [{ opacity: 0, translate: '46px 0' }],
                cutlery,
            ),
            ...FOOD.flatMap((index, order) =>
                moveParts(svg, [index], [{ transform: 'scale(0)' }], {
                    delay: delay + 450 + order * 120,
                    duration: 450,
                    easing: Easing.Spring,
                    origin: CENTRE,
                }),
            ),
            ...moveParts(svg, [10, 11, 12, 13], [{ opacity: 0 }], {
                delay: delay + 900,
                duration: 300,
            }),
        ];
    },
    hover: (svg) => [
        ...moveParts(svg, [0, 1], lift(6, -14), {
            duration: 900,
            easing: 'linear',
        }),
        ...moveParts(svg, [2, 3], lift(-6, -14), {
            delay: 220,
            duration: 900,
            easing: 'linear',
        }),
    ],
};
