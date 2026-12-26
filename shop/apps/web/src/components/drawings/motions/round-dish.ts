import type { Movement } from './movement';
import { CENTRE, sway } from './parts';

export const roundDish: Movement = {
    hover: (drawing) =>
        sway(drawing, [-16, 12, -6], { duration: 1100, origin: CENTRE }),
    parts: [],
};
