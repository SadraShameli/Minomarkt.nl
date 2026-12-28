import type { Movement } from './movement';
import { liftLayers, movePart, partsOf, rise } from './parts';

const LAYER = 'layer';

export const burger: Movement = {
    enter: (drawing, delay) =>
        partsOf(drawing, LAYER).map((layer, order) =>
            movePart(layer, rise(36), {
                delay: delay + order * 80,
                duration: 620,
            }),
        ),
    hover: (drawing) =>
        liftLayers(
            partsOf(drawing, LAYER).map((layer) => [layer]),
            11,
        ),
    parts: [LAYER],
};
