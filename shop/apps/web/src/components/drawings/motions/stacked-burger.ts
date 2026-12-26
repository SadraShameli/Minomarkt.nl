import type { Movement } from './movement';
import { liftLayers, partsOf } from './parts';

const LAYERS = ['bottom-bun', 'meat', 'cheese', 'lettuce', 'top-bun'];

export const stackedBurger: Movement = {
    hover: (drawing) =>
        liftLayers(
            LAYERS.map((layer) => partsOf(drawing, layer)),
            7,
        ),
    parts: LAYERS,
};
