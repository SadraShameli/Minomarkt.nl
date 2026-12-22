import type { Drawing } from './drawing';

import { lift, moveParts, sway } from './parts';

const LETTER = 1;
const LINES = 2;

export const envelope: Drawing = {
    enter: (svg, delay) => {
        const rising = { delay: delay + 200, duration: 1000 };

        return [
            ...moveParts(
                svg,
                [LETTER],
                [
                    { clipPath: 'inset(0 0 40px)', translate: '0 62px' },
                    { clipPath: 'inset(0)', offset: 0.7, translate: '0 -8px' },
                    { clipPath: 'inset(0)', translate: '0 0' },
                ],
                rising,
            ),
            ...moveParts(
                svg,
                [LINES],
                [
                    { translate: '0 62px' },
                    { offset: 0.7, translate: '0 -8px' },
                    { translate: '0 0' },
                ],
                rising,
            ),
        ];
    },
    hover: (svg) => [
        ...moveParts(svg, [LETTER, LINES], lift(0, -13), {
            duration: 1000,
            easing: 'linear',
        }),
        ...sway(svg, [-3, 2], { duration: 1000 }),
    ],
};
