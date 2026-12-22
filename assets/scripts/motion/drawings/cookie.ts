import type { Drawing } from './drawing';

import { lift, moveParts, sway } from './parts';

export const cookie: Drawing = {
    hover: (svg) => [
        ...sway(svg, [-13, 9, -4], { duration: 1200, origin: '45% 55%' }),
        ...moveParts(svg, [8, 9], lift(9, -9), {
            duration: 1100,
            easing: 'linear',
        }),
    ],
};
