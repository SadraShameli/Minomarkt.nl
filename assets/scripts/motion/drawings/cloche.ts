import type { Drawing } from './drawing';

import { moveParts } from './parts';

const COVER = [3, 4, 5, 6, 7];
const COVER_FLOOR = '92px 130px';

export const cloche: Drawing = {
    enter: (svg, delay) =>
        moveParts(
            svg,
            COVER,
            [0, -5, 4, -2, 0].map((turn) => ({
                easing: 'ease-in-out',
                transform: `rotate(${String(turn)}deg)`,
            })),
            {
                box: 'view-box',
                delay: delay + 250,
                duration: 900,
                easing: 'linear',
                origin: COVER_FLOOR,
            },
        ),
    hover: (svg) =>
        moveParts(
            svg,
            COVER,
            [
                { easing: 'ease-in-out', translate: '0 0' },
                { offset: 0.35, translate: '8px -30px' },
                {
                    easing: 'ease-in-out',
                    offset: 0.55,
                    translate: '8px -30px',
                },
                { translate: '0 0' },
            ],
            { duration: 1400, easing: 'linear' },
        ),
};
