import type { Drawing } from './drawing';

import { liftLayers } from './parts';

const LAYERS = [[0, 1], [2], [3], [4], [5, 6, 7, 8, 9, 10, 11, 12, 13]];

export const stackedBurger: Drawing = {
    hover: (svg) => liftLayers(svg, LAYERS, 7),
};
