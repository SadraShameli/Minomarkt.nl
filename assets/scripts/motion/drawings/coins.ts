import type { Drawing } from './drawing';

import { liftLayers, moveParts, rise } from './parts';

const COINS = [
    [0, 1, 2],
    [3, 4, 5, 6, 7],
];

export const coins: Drawing = {
    enter: (svg, delay) =>
        COINS.flatMap((parts, order) =>
            moveParts(svg, parts, rise(24), {
                delay: delay + 100 + order * 220,
                duration: 600,
            }),
        ),
    hover: (svg) => liftLayers(svg, COINS, 18),
};
