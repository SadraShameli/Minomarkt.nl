import type { Drawing } from './drawing';

import { moveWhole } from './parts';

export const coin: Drawing = {
    enter: (svg, delay) =>
        moveWhole(
            svg,
            [
                {
                    opacity: 0,
                    transform:
                        'perspective(600px) rotateY(-540deg) translateY(24px)',
                },
                { offset: 0.2, opacity: 1 },
                { opacity: 1, transform: 'none' },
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
