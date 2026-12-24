import type { Drawing } from './drawing';

import { CENTRE, drawLine, moveParts } from './parts';

const MAP = [0, 1];
const ROAD = 2;
const SHADOW = 3;
const PIN = [4, 5, 6];
const PIN_POINT = '88px 124px';

export const route: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(svg, MAP, [{ opacity: 0, translate: '0 24px' }], {
            delay: delay + 100,
        }),
        ...drawLine(svg, ROAD, { delay: delay + 400, duration: 600 }),
        ...moveParts(svg, [SHADOW], [{ opacity: 0, transform: 'scale(0)' }], {
            delay: delay + 750,
            duration: 500,
            origin: CENTRE,
        }),
        ...moveParts(svg, PIN, [{ opacity: 0, transform: 'scale(0)' }], {
            box: 'view-box',
            delay: delay + 700,
            origin: PIN_POINT,
        }),
    ],
    hover: (svg) => {
        const timing = { duration: 1000, easing: 'linear' };

        return [
            ...moveParts(
                svg,
                PIN,
                [
                    { easing: 'ease-out', translate: '0 0' },
                    { easing: 'ease-in', offset: 0.35, translate: '0 -24px' },
                    { easing: 'ease-out', offset: 0.65, translate: '0 0' },
                    { easing: 'ease-in', offset: 0.82, translate: '0 -6px' },
                    { translate: '0 0' },
                ],
                timing,
            ),
            ...moveParts(
                svg,
                [SHADOW],
                [
                    { easing: 'ease-out', transform: 'none' },
                    {
                        easing: 'ease-in',
                        offset: 0.35,
                        transform: 'scale(0.55)',
                    },
                    { easing: 'ease-out', offset: 0.65, transform: 'none' },
                    {
                        easing: 'ease-in',
                        offset: 0.82,
                        transform: 'scale(0.88)',
                    },
                    { transform: 'none' },
                ],
                { ...timing, origin: CENTRE },
            ),
        ];
    },
};
