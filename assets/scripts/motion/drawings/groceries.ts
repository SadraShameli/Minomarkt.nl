import type { Drawing } from './drawing';

import { lift, moveParts } from './parts';

const GOODS = [[0, 1, 2], [4, 5, 6], [3]];

export const groceries: Drawing = {
    hover: (svg) =>
        GOODS.flatMap((good, order) =>
            moveParts(svg, good, lift(0, -14), {
                delay: order * 130,
                duration: 850,
                easing: 'linear',
            }),
        ),
};
