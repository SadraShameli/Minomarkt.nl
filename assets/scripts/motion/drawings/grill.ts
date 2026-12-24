import type { Drawing } from './drawing';

import { CENTRE, moveParts, sway } from './parts';

const TURN = 920;

const turnMeat = (
    svg: SVGSVGElement,
    delay: number,
    iterations: number,
): Animation[] => [
    ...moveParts(
        svg,
        [5],
        [
            { easing: 'ease-out', translate: '0 0' },
            { easing: 'ease-in-out', offset: 0.25, translate: '9px 0' },
            { easing: 'ease-in', offset: 0.75, translate: '-9px 0' },
            { translate: '0 0' },
        ],
        { delay, duration: TURN, easing: 'linear', iterations },
    ),
    ...moveParts(
        svg,
        [3, 4],
        [1, 0.94, 1].map((width) => ({
            easing: 'ease-in-out',
            transform: `scaleX(${String(width)})`,
        })),
        {
            delay,
            duration: TURN,
            easing: 'linear',
            iterations,
            origin: CENTRE,
        },
    ),
];

export const grill: Drawing = {
    enter: (svg, delay, isLooping) =>
        turnMeat(svg, delay, isLooping ? Infinity : 3),
    hover: (svg, isLooping) => [
        ...sway(svg, [-3, 3, -2], { duration: TURN, origin: '50% 100%' }),
        ...(isLooping ? [] : turnMeat(svg, 0, 2)),
    ],
};
