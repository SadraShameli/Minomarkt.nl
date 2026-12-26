import type { Movement } from './movement';
import { hop, lift, moveParts, rise, riseWhole } from './parts';

const RECEIPT = 'receipt';

export const bag: Movement = {
    enter: (drawing, delay) => [
        ...riseWhole(drawing, delay),
        ...moveParts(drawing, RECEIPT, rise(16), {
            delay: delay + 350,
            duration: 500,
        }),
    ],
    hover: (drawing) => [
        ...hop(drawing),
        ...moveParts(drawing, RECEIPT, lift(0, -12), {
            delay: 150,
            duration: 850,
            easing: 'linear',
        }),
    ],
    parts: [RECEIPT],
};
