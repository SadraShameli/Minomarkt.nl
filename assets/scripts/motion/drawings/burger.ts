import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { fall, liftLayers, moveParts } from './parts';

const LAYERS = [0, 1, 2, 3, 4, 5, 6];

export const burger: Drawing = {
    enter: (svg, delay) =>
        LAYERS.flatMap((layer) =>
            moveParts(svg, [layer], fall(150), {
                delay: delay + layer * 110,
                duration: 620,
                easing: Easing.Spring,
            }),
        ),
    hover: (svg) =>
        liftLayers(
            svg,
            LAYERS.map((layer) => [layer]),
            11,
        ),
};
