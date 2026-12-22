import type { Drawing } from './drawing';

import { FLOOR, moveParts } from './parts';

const HANDS = [
    { index: 13, turn: 360 },
    { index: 14, turn: 720 },
];

export const clock: Drawing = {
    hover: (svg) =>
        HANDS.flatMap(({ index, turn }) =>
            moveParts(
                svg,
                [index],
                [{ rotate: '0deg' }, { rotate: `${String(turn)}deg` }],
                { duration: 1700, easing: 'ease-in-out', origin: FLOOR },
            ),
        ),
};
