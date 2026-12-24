import type { Drawing } from './drawing';

import { hop, riseWhole } from './parts';

export const wrap: Drawing = {
    enter: (svg, delay) => riseWhole(svg, delay, -10),
    hover: (svg) => hop(svg, { duration: 1050, height: 14, tilt: 9 }),
};
