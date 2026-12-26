import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, drawLine, lift, moveParts, rise } from './parts';

const RINGS = 'rings';
const DAYS = 'days';
const TODAY = 'today';
const CHECK = 'check';

export const calendar: Movement = {
    enter: (drawing, delay) => [
        ...moveParts(drawing, RINGS, rise(18), {
            delay: delay + 100,
            duration: 500,
        }),
        ...moveParts(drawing, DAYS, [{ opacity: 0 }], {
            delay: delay + 250,
            duration: 400,
        }),
        ...moveParts(drawing, TODAY, [{ transform: 'scale(0)' }], {
            delay: delay + 500,
            duration: 450,
            easing: Easing.Spring,
            origin: CENTRE,
        }),
        ...drawLine(drawing, CHECK, { delay: delay + 800, duration: 350 }),
    ],
    hover: (drawing) => [
        ...moveParts(drawing, RINGS, lift(0, -8), {
            duration: 800,
            easing: 'linear',
        }),
        ...[TODAY, CHECK].flatMap((name) =>
            moveParts(drawing, name, lift(0, -14), {
                delay: 120,
                duration: 850,
                easing: 'linear',
            }),
        ),
    ],
    parts: [RINGS, DAYS, TODAY, CHECK],
};
