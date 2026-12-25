import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { CENTRE, moveParts, sway } from './parts';

const HANDLE = [0, 1, 2];
const EARPIECE = [3, 4];
const MOUTHPIECE = [5, 6];
const SOUND = 7;

const SNAP: Keyframe[] = [
    { opacity: 0, transform: 'scale(0.4)' },
    { offset: 0.4, opacity: 1 },
    { opacity: 1, transform: 'none' },
];

export const receiver: Drawing = {
    enter: (svg, delay) => [
        ...moveParts(svg, HANDLE, [{ opacity: 0, translate: '0 18px' }], {
            delay: delay + 100,
        }),
        ...[EARPIECE, MOUTHPIECE].flatMap((end, order) =>
            moveParts(svg, end, SNAP, {
                delay: delay + 450 + order * 160,
                duration: 500,
                easing: Easing.Spring,
                origin: CENTRE,
            }),
        ),
        ...moveParts(svg, [SOUND], [{ opacity: 0 }], {
            delay: delay + 950,
            duration: 350,
        }),
    ],
    hover: (svg) => [
        ...sway(svg, [-12, 12, -10, 8, -4], {
            duration: 1000,
            origin: CENTRE,
        }),
        ...moveParts(
            svg,
            [SOUND],
            [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }],
            { duration: 1000 },
        ),
    ],
};
