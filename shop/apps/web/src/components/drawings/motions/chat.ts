import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, GROW, movePart, moveParts, partsOf } from './parts';

const FIRST_BUBBLE = 'first-bubble';
const LINES = 'lines';
const SECOND_BUBBLE = 'second-bubble';
const DOT = 'dot';

export const chat: Movement = {
    enter: (drawing, delay) => [
        ...moveParts(drawing, FIRST_BUBBLE, GROW, {
            delay: delay + 100,
            easing: Easing.Spring,
            origin: '23% 100%',
        }),
        ...moveParts(drawing, LINES, [{ opacity: 0 }], {
            delay: delay + 350,
            duration: 350,
        }),
        ...moveParts(drawing, SECOND_BUBBLE, GROW, {
            delay: delay + 600,
            easing: Easing.Spring,
            origin: '77% 100%',
        }),
        ...partsOf(drawing, DOT).map((dot, order) =>
            movePart(dot, GROW, {
                delay: delay + 950 + order * 130,
                duration: 400,
                easing: Easing.Spring,
                origin: CENTRE,
            }),
        ),
    ],
    hover: (drawing) =>
        partsOf(drawing, DOT).map((dot, order) =>
            movePart(
                dot,
                [
                    { easing: 'ease-out', translate: '0 0' },
                    { easing: 'ease-in', offset: 0.4, translate: '0 -13px' },
                    { easing: 'ease-out', offset: 0.75, translate: '0 0' },
                    { easing: 'ease-in', offset: 0.88, translate: '0 -3px' },
                    { translate: '0 0' },
                ],
                { delay: order * 150, duration: 650, easing: 'linear' },
            ),
        ),
    parts: [FIRST_BUBBLE, LINES, SECOND_BUBBLE, DOT],
};
