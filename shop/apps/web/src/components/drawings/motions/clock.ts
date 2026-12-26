import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { FLOOR, moveParts } from './parts';

const HANDS = [
    { name: 'hour', turn: 360 },
    { name: 'minute', turn: 720 },
];
const TIME = 1700;

export const clock: Movement = {
    enter: (drawing, delay) =>
        HANDS.flatMap(({ name, turn }) =>
            moveParts(
                drawing,
                name,
                [{ rotate: `${-turn}deg` }, { rotate: '0deg' }],
                { delay, duration: TIME, easing: Easing.Soft, origin: FLOOR },
            ),
        ),
    hover: (drawing) =>
        HANDS.flatMap(({ name, turn }) =>
            moveParts(
                drawing,
                name,
                [{ rotate: '0deg' }, { rotate: `${turn}deg` }],
                { duration: TIME, easing: 'ease-in-out', origin: FLOOR },
            ),
        ),
    parts: HANDS.map(({ name }) => name),
};
