import type { Movement } from './movement';
import { hop } from './parts';

export const parcel: Movement = {
    hover: (drawing) => hop(drawing, { height: 12, tilt: 4 }),
    parts: [],
};
