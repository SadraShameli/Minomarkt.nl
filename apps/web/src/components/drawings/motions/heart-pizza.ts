import type { Movement } from './movement';
import { moveWhole } from './parts';

const BEATS = [1.08, 0.97, 1.06, 1];

function beat(drawing: SVGSVGElement, start: number, delay = 0): Animation[] {
    return moveWhole(
        drawing,
        [start, ...BEATS].map((size) => ({
            easing: 'ease-in-out',
            transform: `scale(${size})`,
        })),
        { delay, duration: 1100, easing: 'linear' },
    );
}

export const heartPizza: Movement = {
    enter: (drawing, delay) => beat(drawing, 0.9, delay + 150),
    hover: (drawing) => beat(drawing, 1),
    parts: [],
};
