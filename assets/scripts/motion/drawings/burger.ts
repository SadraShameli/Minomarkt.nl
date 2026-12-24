import type { Drawing } from './drawing';

import { liftLayers, moveParts, rise } from './parts';

const LAYERS = [0, 1, 2, 3, 4, 5, 6];

export const burger: Drawing = {
    enter: (svg, delay) =>
        LAYERS.flatMap((layer) =>
            moveParts(svg, [layer], rise(36), {
                delay: delay + layer * 80,
                duration: 620,
            }),
        ),
    hover: (svg) =>
        liftLayers(
            svg,
            LAYERS.map((layer) => [layer]),
            11,
        ),
};
