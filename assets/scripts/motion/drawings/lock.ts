import type { Drawing } from './drawing';

import { FLOOR, lift, moveParts, sway } from './parts';

export const lock: Drawing = {
    hover: (svg) => [
        ...sway(svg, [-4, 4, -2], { duration: 1000, origin: FLOOR }),
        ...moveParts(svg, [0], lift(0, -9), {
            duration: 1000,
            easing: 'linear',
        }),
    ],
};
