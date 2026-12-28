import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, FLOOR, moveParts, moveWhole } from './parts';

const LINES = 'lines';
const PIZZA = 'pizza';
const CARD = 'card';

export const menuScreen: Movement = {
    enter: (drawing, delay) => [
        ...moveWhole(
            drawing,
            [
                { opacity: 0, translate: '0 60px' },
                { offset: 0.3, opacity: 1 },
                { opacity: 1, translate: '0 0' },
            ],
            { delay, duration: 800 },
        ),
        ...moveParts(
            drawing,
            LINES,
            [{ transform: 'scaleX(0)' }, { transform: 'none' }],
            { delay: delay + 420, duration: 520, origin: '0 50%' },
        ),
        ...moveParts(
            drawing,
            PIZZA,
            [{ transform: 'scale(0) rotate(-120deg)' }, { transform: 'none' }],
            {
                delay: delay + 560,
                duration: 620,
                easing: Easing.Spring,
                origin: CENTRE,
            },
        ),
        ...moveParts(
            drawing,
            CARD,
            [
                {
                    opacity: 0,
                    transform: 'translate(40px, 50px) rotate(16deg)',
                },
                { offset: 0.3, opacity: 1 },
                { opacity: 1, transform: 'none' },
            ],
            { delay: delay + 640, duration: 800, origin: FLOOR },
        ),
    ],
    hover: (drawing) => [
        ...moveParts(
            drawing,
            PIZZA,
            [{ transform: 'none' }, { transform: 'rotate(360deg)' }],
            {
                duration: 1100,
                easing: 'cubic-bezier(0.3, 0.75, 0.2, 1)',
                origin: CENTRE,
            },
        ),
        ...moveParts(
            drawing,
            CARD,
            [
                { easing: 'ease-in-out', transform: 'none' },
                {
                    easing: 'ease-in-out',
                    offset: 0.3,
                    transform: 'rotate(7deg) translateY(-6px)',
                },
                {
                    easing: 'ease-in-out',
                    offset: 0.65,
                    transform: 'rotate(-4deg)',
                },
                { transform: 'none' },
            ],
            { duration: 900, easing: 'linear', origin: FLOOR },
        ),
    ],
    parts: [LINES, PIZZA, CARD],
};
