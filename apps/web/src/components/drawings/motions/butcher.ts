import type { Movement } from './movement';
import { hop } from './parts';

export const butcher: Movement = {
    hover: (drawing) => hop(drawing, { height: 13, tilt: 7 }),
    parts: [],
};
