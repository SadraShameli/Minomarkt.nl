import type { Movement } from './movement';
import { lift, moveParts } from './parts';

const TOP_TIER = 'top-tier';
const FRUIT = 'fruit';
const TIMING = { duration: 1000, easing: 'linear' };

export const birthday: Movement = {
    hover: (drawing) => [
        ...moveParts(drawing, TOP_TIER, lift(0, -9), TIMING),
        ...moveParts(drawing, FRUIT, lift(0, -22), TIMING),
    ],
    parts: [TOP_TIER, FRUIT],
};
