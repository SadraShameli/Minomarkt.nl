import type { Movement } from './movement';
import { drawLine, moveParts, moveWhole } from './parts';

const HEAD = 'head';
const SHOULDERS = 'shoulders';
const LINES = 'lines';

export const card: Movement = {
    enter: (drawing, delay) => [
        ...moveWhole(
            drawing,
            [
                { transform: 'perspective(600px) rotateY(85deg)' },
                { transform: 'none' },
            ],
            { delay, duration: 800 },
        ),
        ...moveParts(
            drawing,
            SHOULDERS,
            [{ opacity: 0, translate: '0 24px' }],
            { delay: delay + 450, duration: 500 },
        ),
        ...moveParts(drawing, HEAD, [{ opacity: 0, translate: '0 18px' }], {
            delay: delay + 540,
            duration: 500,
        }),
        ...drawLine(drawing, LINES, { delay: delay + 600, duration: 700 }),
    ],
    hover: (drawing) =>
        moveWhole(
            drawing,
            [0, -26, 16, 0].map((turn) => ({
                easing: 'ease-in-out',
                transform: `perspective(600px) rotateY(${turn}deg)`,
            })),
            { duration: 1100, easing: 'linear' },
        ),
    parts: [HEAD, SHOULDERS, LINES],
};
