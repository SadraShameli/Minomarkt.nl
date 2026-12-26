import type { Movement } from './movement';
import { moveWhole } from './parts';

export const pizza: Movement = {
    enter: (drawing, delay) =>
        moveWhole(
            drawing,
            [{ transform: 'translateX(120%) rotate(200deg)' }],
            {
                delay,
                duration: 1700,
                easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
            },
        ),
    hover: (drawing) =>
        moveWhole(
            drawing,
            [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
            { duration: 2200, easing: 'ease-in-out' },
        ),
    parts: [],
};
