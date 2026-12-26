import type { Movement } from './movement';
import { lift, moveParts, sway } from './parts';

const LETTER = 'letter';
const LINES = 'lines';

export const envelope: Movement = {
    enter: (drawing, delay) => {
        const rising = { delay: delay + 200, duration: 1000 };

        return [
            ...moveParts(
                drawing,
                LETTER,
                [
                    { clipPath: 'inset(0 0 40px)', translate: '0 62px' },
                    { clipPath: 'inset(0)', translate: '0 0' },
                ],
                rising,
            ),
            ...moveParts(
                drawing,
                LINES,
                [{ translate: '0 62px' }, { translate: '0 0' }],
                rising,
            ),
        ];
    },
    hover: (drawing) => [
        ...[LETTER, LINES].flatMap((name) =>
            moveParts(drawing, name, lift(0, -13), {
                duration: 1000,
                easing: 'linear',
            }),
        ),
        ...sway(drawing, [-3, 2], { duration: 1000 }),
    ],
    parts: [LETTER, LINES],
};
