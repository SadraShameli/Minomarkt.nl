import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { hop, moveWhole } from './parts';

export const wrap: Drawing = {
    enter: (svg, delay) =>
        moveWhole(
            svg,
            [
                { transform: 'translateY(-37%) rotate(-14deg)' },
                {
                    easing: 'ease-out',
                    offset: 0.45,
                    transform: 'scale(1.06, 0.92)',
                },
                {
                    offset: 0.72,
                    transform: 'translateY(-8%) rotate(6deg)',
                },
                { transform: 'none' },
            ],
            { delay, duration: 900, easing: Easing.Fall, origin: '50% 100%' },
        ),
    hover: (svg) => hop(svg, { duration: 1050, height: 14, tilt: 9 }),
};
