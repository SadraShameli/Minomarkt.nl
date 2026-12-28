import type { Movement } from './movement';
import { hop } from './parts';

export const servedDish: Movement = {
    hover: (drawing) => hop(drawing, { height: 14, tilt: 5 }),
    parts: [],
};
