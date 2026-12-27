import { Easing } from '~/components/motion/timing';

import type { Movement } from './movement';
import { CENTRE, movePart, partsOf } from './parts';

const SLICE = 'slice';
const LIFT = 0.22;

export const pointsPizza: Movement = {
    enter: (drawing, delay) =>
        partsOf(drawing, SLICE).map((slice, order) =>
            movePart(slice, [{ opacity: 0, transform: 'scale(0.5)' }], {
                delay: delay + 200 + order * 90,
                duration: 620,
                easing: Easing.Spring,
                origin: CENTRE,
            }),
        ),
    hover: (drawing) =>
        partsOf(drawing, SLICE).map((slice, order) => {
            const x = slice.style.getPropertyValue('--slice-x');
            const y = slice.style.getPropertyValue('--slice-y');

            return movePart(
                slice,
                [0, LIFT, 0].map((share) => ({
                    easing: 'ease-in-out',
                    translate: `calc(${x} * ${share}) calc(${y} * ${share})`,
                })),
                { delay: order * 70, duration: 700, easing: 'linear' },
            );
        }),
    parts: [SLICE],
};
