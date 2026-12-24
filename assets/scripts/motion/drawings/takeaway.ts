import type { Drawing } from './drawing';

import { hop, moveParts, riseWhole } from './parts';

const HANDLE = 5;

export const takeaway: Drawing = {
    enter: (svg, delay) => riseWhole(svg, delay, -6),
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
