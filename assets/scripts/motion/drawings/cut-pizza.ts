import type { Drawing } from './drawing';

import { lift, moveParts, sway } from './parts';

const SLICE = 14;

export const cutPizza: Drawing = {
    hover: (svg) => [
        ...sway(svg, [-7, 4], { duration: 1000 }),
        ...moveParts(svg, [SLICE], lift(9, -9), {
            duration: 1000,
            easing: 'linear',
        }),
    ],
};
