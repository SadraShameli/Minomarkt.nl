import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, lift, movePart, moveParts, partsOf } from './parts';

const FORK = 'fork';
const KNIFE = 'knife';
const FOOD = 'food';
const TOPPING = 'topping';

export const plate: Movement = {
    enter: (drawing, delay) => {
        const cutlery = { delay: delay + 100, duration: 700 };

        return [
            ...moveParts(
                drawing,
                FORK,
                [{ opacity: 0, translate: '-46px 0' }],
                cutlery,
            ),
            ...moveParts(
                drawing,
                KNIFE,
                [{ opacity: 0, translate: '46px 0' }],
                cutlery,
            ),
            ...partsOf(drawing, FOOD).map((food, order) =>
                movePart(food, [{ transform: 'scale(0)' }], {
                    delay: delay + 450 + order * 120,
                    duration: 450,
                    easing: Easing.Spring,
                    origin: CENTRE,
                }),
            ),
            ...moveParts(drawing, TOPPING, [{ opacity: 0 }], {
                delay: delay + 900,
                duration: 300,
            }),
        ];
    },
    hover: (drawing) => [
        ...moveParts(drawing, FORK, lift(6, -14), {
            duration: 900,
            easing: 'linear',
        }),
        ...moveParts(drawing, KNIFE, lift(-6, -14), {
            delay: 220,
            duration: 900,
            easing: 'linear',
        }),
    ],
    parts: [FORK, KNIFE, FOOD, TOPPING],
};
