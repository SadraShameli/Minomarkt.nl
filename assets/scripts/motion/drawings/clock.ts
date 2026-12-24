import { Easing } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

import { FLOOR, moveParts } from './parts';

const HANDS = [
    { index: 13, turn: 360 },
    { index: 14, turn: 720 },
];

function turnHands(
    svg: SVGSVGElement,
    direction: 1 | -1,
    delay = 0,
): Animation[] {
    return HANDS.flatMap(({ index, turn }) =>
        moveParts(
            svg,
            [index],
            [
                { rotate: `${String(direction < 0 ? -turn : 0)}deg` },
                { rotate: `${String(direction < 0 ? 0 : turn)}deg` },
            ],
            {
                delay,
                duration: 1700,
                easing: direction < 0 ? Easing.Soft : 'ease-in-out',
                origin: FLOOR,
            },
        ),
    );
}

export const clock: Drawing = {
    enter: (svg, delay) => turnHands(svg, -1, delay),
    hover: (svg) => turnHands(svg, 1),
};
