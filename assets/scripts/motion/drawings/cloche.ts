import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { FLOOR, moveParts } from './parts';

const COVER = [3, 4, 5, 6, 7];

export const cloche: Drawing = {
    enter: (svg, delay) =>
        moveParts(
            svg,
            COVER,
            [
                { transform: 'none' },
                {
                    easing: 'ease-in-out',
                    offset: 0.4,
                    transform: 'translate(26px, -50px) rotate(9deg)',
                },
                {
                    easing: Easing.Glide,
                    offset: 0.58,
                    transform: 'translate(26px, -50px) rotate(9deg)',
                },
                { transform: 'none' },
            ],
            { delay: delay + 250, duration: 1700, origin: FLOOR },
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
