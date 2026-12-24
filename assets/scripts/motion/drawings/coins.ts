import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { fall, liftLayers, moveParts } from './parts';

const COINS = [
    [0, 1, 2],
    [3, 4, 5, 6, 7],
];

export const coins: Drawing = {
    enter: (svg, delay) =>
        COINS.flatMap((parts, order) =>
            moveParts(svg, parts, fall(90), {
                delay: delay + 100 + order * 220,
                duration: 600,
                easing: Easing.Spring,
            }),
        ),
    hover: (svg) => liftLayers(svg, COINS, 18),
};
