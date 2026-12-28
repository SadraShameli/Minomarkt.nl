import type { Movement } from './movement';
import { CENTRE, FLOOR, moveParts, sway } from './parts';

const CUTS = 'cuts';
const MEAT = 'meat';
const TURN = 920;

const Turns = { Entering: 3, Hovering: 2, Repeating: 5 } as const;

function turnMeat(
    drawing: SVGSVGElement,
    delay: number,
    iterations: number,
): Animation[] {
    const timing = { delay, duration: TURN, easing: 'linear', iterations };

    return [
        ...moveParts(
            drawing,
            CUTS,
            [
                { easing: 'ease-out', translate: '0 0' },
                { easing: 'ease-in-out', offset: 0.25, translate: '9px 0' },
                { easing: 'ease-in', offset: 0.75, translate: '-9px 0' },
                { translate: '0 0' },
            ],
            timing,
        ),
        ...moveParts(
            drawing,
            MEAT,
            [1, 0.94, 1].map((width) => ({
                easing: 'ease-in-out',
                transform: `scaleX(${width})`,
            })),
            { ...timing, origin: CENTRE },
        ),
    ];
}

export const grill: Movement = {
    enter: (drawing, delay, isRepeating) =>
        turnMeat(
            drawing,
            delay,
            isRepeating ? Turns.Repeating : Turns.Entering,
        ),
    hover: (drawing) => [
        ...sway(drawing, [-3, 3, -2], { duration: TURN, origin: FLOOR }),
        ...turnMeat(drawing, 0, Turns.Hovering),
    ],
    parts: [CUTS, MEAT],
};
