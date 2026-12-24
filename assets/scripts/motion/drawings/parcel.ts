import type { Drawing } from './drawing';

import { hop } from './parts';

export const parcel: Drawing = {
    hover: (svg) => hop(svg, { height: 12, tilt: 4 }),
};
