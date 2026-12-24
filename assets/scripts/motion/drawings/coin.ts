import type { Drawing } from './drawing';

import { moveWhole } from './parts';

export const coin: Drawing = {
    enter: (svg, delay) =>
        moveWhole(
            svg,
            [
                {
                    transform:
                        'perspective(600px) rotateY(-540deg) translateY(-40px)',
                },
                { transform: 'none' },
            ],
            { delay, duration: 1300 },
        ),
    hover: (svg) =>
        moveWhole(
            svg,
            [
                { transform: 'perspective(600px) rotateY(0deg)' },
                { transform: 'perspective(600px) rotateY(360deg)' },
            ],
            { duration: 1200, easing: 'ease-in-out' },
        ),
};
