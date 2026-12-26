import type { Movement } from './movement';
import { liftCover } from './parts';

export const gathering: Movement = {
    hover: liftCover,
    parts: ['cover'],
};
