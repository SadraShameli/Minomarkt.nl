import type { Movement } from './movement';
import { lift, moveParts, rise } from './parts';

const ROOF = 'roof';
const DOOR = 'door';
const WINDOW = 'window';

export const house: Movement = {
    enter: (drawing, delay) => [
        ...moveParts(drawing, ROOF, rise(24), {
            delay: delay + 150,
            duration: 650,
        }),
        ...moveParts(drawing, WINDOW, [{ opacity: 0.15 }, { opacity: 1 }], {
            delay: delay + 800,
            duration: 500,
            easing: 'steps(2)',
        }),
        ...moveParts(drawing, DOOR, [{ transform: 'scaleX(0.2)' }], {
            delay: delay + 600,
            origin: '0 50%',
        }),
    ],
    hover: (drawing) => [
        ...moveParts(drawing, ROOF, lift(0, -14), {
            duration: 1000,
            easing: 'linear',
        }),
        ...moveParts(
            drawing,
            WINDOW,
            [1, 0.25, 1, 0.4, 1].map((opacity) => ({ opacity })),
            { delay: 250, duration: 900, easing: 'linear' },
        ),
    ],
    parts: [ROOF, DOOR, WINDOW],
};
