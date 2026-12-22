import type { Drawing } from './drawing';

import { moveWhole } from './parts';

export const pizza: Drawing = {
    enter: (svg, delay) =>
        moveWhole(svg, [{ transform: 'translateX(120%) rotate(200deg)' }], {
            delay,
            duration: 1700,
            easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
        }),
    hover: (svg) =>
        moveWhole(
            svg,
            [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
            { duration: 2200, easing: 'ease-in-out' },
        ),
};
