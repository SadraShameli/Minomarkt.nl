import type { Drawing } from './drawing';

import { hop } from './parts';

export const butcher: Drawing = {
    hover: (svg) => hop(svg, { height: 13, tilt: 7 }),
};
