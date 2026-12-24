import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { hop, moveParts, moveWhole } from './parts';

const HANDLE = 5;

export const takeaway: Drawing = {
    enter: (svg, delay) => [
        ...moveWhole(
            svg,
            [
                { transform: 'translateY(-60%) rotate(-8deg)' },
                {
                    easing: 'ease-out',
                    offset: 0.5,
                    transform: 'scale(1.06, 0.92)',
                },
                { offset: 0.76, transform: 'scale(0.98, 1.03)' },
                { transform: 'none' },
            ],
            { delay, duration: 850, easing: Easing.Fall, origin: '50% 100%' },
        ),
        ...moveParts(
            svg,
            [HANDLE],
            [
                { transform: 'scaleY(-0.7)' },
                { offset: 0.5, transform: 'scaleY(1.2)' },
                { offset: 0.75, transform: 'scaleY(0.9)' },
                { transform: 'none' },
            ],
            { delay: delay + 380, duration: 900, origin: '50% 0%' },
        ),
    ],
    hover: (svg) => [
        ...hop(svg),
        ...moveParts(
            svg,
            [HANDLE],
            [
                { transform: 'none' },
                { offset: 0.35, transform: 'scaleY(-0.55)' },
                { offset: 0.7, transform: 'scaleY(1.15)' },
                { transform: 'none' },
            ],
            { duration: 850, origin: '50% 0%' },
        ),
    ],
};
