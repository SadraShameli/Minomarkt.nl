import type { Drawing } from './drawing';

import { CENTRE, hop, sway } from './parts';

export const servedDish: Drawing = {
    hover: (svg) => hop(svg, { height: 14, tilt: 5 }),
};

export const roundDish: Drawing = {
    hover: (svg) =>
        sway(svg, [-16, 12, -6], { duration: 1100, origin: CENTRE }),
};
