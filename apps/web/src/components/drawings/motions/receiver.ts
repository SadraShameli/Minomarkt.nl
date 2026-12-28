import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, GROW, moveParts, sway } from './parts';

const HANDLE = 'handle';
const ENDS = ['earpiece', 'mouthpiece'];
const SOUND = 'sound';

export const receiver: Movement = {
    enter: (drawing, delay) => [
        ...moveParts(drawing, HANDLE, [{ opacity: 0, translate: '0 18px' }], {
            delay: delay + 100,
        }),
        ...ENDS.flatMap((end, order) =>
            moveParts(drawing, end, GROW, {
                delay: delay + 450 + order * 160,
                duration: 500,
                easing: Easing.Spring,
                origin: CENTRE,
            }),
        ),
        ...moveParts(drawing, SOUND, [{ opacity: 0 }], {
            delay: delay + 950,
            duration: 350,
        }),
    ],
    hover: (drawing) => [
        ...sway(drawing, [-12, 12, -10, 8, -4], {
            duration: 1000,
            origin: CENTRE,
        }),
        ...moveParts(
            drawing,
            SOUND,
            [{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }],
            { duration: 1000 },
        ),
    ],
    parts: [HANDLE, ...ENDS, SOUND],
};
