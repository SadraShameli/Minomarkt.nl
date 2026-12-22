import type { Drawing } from './drawing';

import { moveWhole } from './parts';

const BEATS = [1, 1.16, 0.96, 1.12, 1, 1];

const beat = (svg: SVGSVGElement, delay: number): Animation[] =>
    moveWhole(
        svg,
        BEATS.map((size) => ({
            easing: 'ease-in-out',
            transform: `scale(${String(size)})`,
        })),
        { delay, duration: 1000, easing: 'linear' },
    );

export const heart: Drawing = {
    enter: beat,
    hover: (svg) => beat(svg, 0),
};
