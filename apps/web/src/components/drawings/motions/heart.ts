import type { Movement } from './movement';
import { moveWhole } from './parts';

const BEATS = [1, 1.16, 0.96, 1.12, 1, 1];

function beat(drawing: SVGSVGElement, delay: number): Animation[] {
    return moveWhole(
        drawing,
        BEATS.map((size) => ({
            easing: 'ease-in-out',
            transform: `scale(${size})`,
        })),
        { delay, duration: 1000, easing: 'linear' },
    );
}

export const heart: Movement = {
    enter: (drawing, delay) => beat(drawing, delay),
    hover: (drawing) => beat(drawing, 0),
    parts: [],
};
