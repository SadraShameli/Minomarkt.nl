import type { Movement } from './movement';
import { hop, riseWhole } from './parts';

export const wrap: Movement = {
    enter: (drawing, delay) => riseWhole(drawing, delay, -10),
    hover: (drawing) => hop(drawing, { duration: 1050, height: 14, tilt: 9 }),
    parts: [],
};
