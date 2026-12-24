import type { Drawing } from './drawing';

import { drawLine, moveParts, moveWhole } from './parts';

export const card: Drawing = {
    enter: (svg, delay) => [
        ...moveWhole(
            svg,
            [
                { transform: 'perspective(600px) rotateY(85deg)' },
                { transform: 'none' },
            ],
            { delay, duration: 800 },
        ),
        ...moveParts(svg, [5], [{ opacity: 0, translate: '0 24px' }], {
            delay: delay + 450,
            duration: 500,
        }),
        ...moveParts(svg, [4], [{ opacity: 0, translate: '0 18px' }], {
            delay: delay + 540,
            duration: 500,
        }),
        ...drawLine(svg, 6, { delay: delay + 600, duration: 700 }),
    ],
    hover: (svg) =>
        moveWhole(
            svg,
            [0, -26, 16, 0].map((turn) => ({
                easing: 'ease-in-out',
                transform: `perspective(600px) rotateY(${String(turn)}deg)`,
            })),
            { duration: 1100, easing: 'linear' },
        ),
};
