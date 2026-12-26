import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, drawLine, moveParts, sway } from './parts';

const MESSAGE = 'message';
const WORDS = 'words';
const CHECK = 'check';
const BUTTON = 'button';

export const phone: Movement = {
    enter: (drawing, delay) => [
        ...moveParts(
            drawing,
            MESSAGE,
            [{ opacity: 0, translate: '-30px 0' }],
            { delay: delay + 150 },
        ),
        ...moveParts(drawing, WORDS, [{ opacity: 0 }], {
            delay: delay + 400,
            duration: 400,
        }),
        ...drawLine(drawing, CHECK, { delay: delay + 750, duration: 420 }),
        ...moveParts(
            drawing,
            BUTTON,
            [
                { opacity: 0, transform: 'scale(0.6)' },
                { opacity: 1, transform: 'none' },
            ],
            {
                delay: delay + 950,
                duration: 500,
                easing: Easing.Spring,
                origin: CENTRE,
            },
        ),
    ],
    hover: (drawing) =>
        sway(drawing, [-8, 8, -7, 6, -4], { duration: 1100, origin: CENTRE }),
    parts: [MESSAGE, WORDS, CHECK, BUTTON],
};
