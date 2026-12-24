import type { Drawing } from './drawing';

import { moveWhole } from './parts';

const BEATS = [1.08, 0.97, 1.06, 1];

const beat = (svg: SVGSVGElement, start: number, delay = 0): Animation[] =>
    moveWhole(
        svg,
        [start, ...BEATS].map((size) => ({
            easing: 'ease-in-out',
            transform: `scale(${String(size)})`,
        })),
        { delay, duration: 1100, easing: 'linear' },
    );

export const heartPizza: Drawing = {
    enter: (svg, delay) => beat(svg, 0.9, delay + 150),
    hover: (svg) => beat(svg, 1),
};
