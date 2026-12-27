import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { FLOOR, moveParts, moveWhole, sway } from './parts';

const LEAVES = [
    { name: 'left-leaves', origin: '100% 100%', wait: 450 },
    { name: 'right-leaves', origin: '0 100%', wait: 560 },
];

export const wheat: Movement = {
    enter: (drawing, delay) => [
        ...moveWhole(
            drawing,
            [{ transform: 'scaleY(0.2)' }, { transform: 'none' }],
            { delay, duration: 800, origin: FLOOR },
        ),
        ...LEAVES.flatMap(({ name, origin, wait }) =>
            moveParts(drawing, name, [{ transform: 'scale(0)' }], {
                delay: delay + wait,
                duration: 550,
                easing: Easing.Spring,
                origin,
            }),
        ),
    ],
    hover: (drawing) =>
        sway(drawing, [-8, 7, -4], { duration: 1200, origin: FLOOR }),
    parts: LEAVES.map(({ name }) => name),
};
