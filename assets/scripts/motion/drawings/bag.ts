import type { Drawing } from './drawing';

import { hop, lift, moveParts, rise, riseWhole } from './parts';

const RECEIPT = 6;

export const bag: Drawing = {
    enter: (svg, delay) => [
        ...riseWhole(svg, delay),
        ...moveParts(svg, [RECEIPT], rise(16), {
            delay: delay + 350,
            duration: 500,
        }),
    ],
    hover: (svg) => [
        ...hop(svg),
        ...moveParts(svg, [RECEIPT], lift(0, -12), {
            delay: 150,
            duration: 850,
            easing: 'linear',
        }),
    ],
};
