import { Easing } from '~/scripts/motion/timing';

import { CENTRE, moveParts } from './parts';

const FOOD = [7, 8, 9];

export function plate(svg: SVGSVGElement, delay: number): Animation[] {
    const cutlery = { delay: delay + 100, duration: 700 };

    return [
        ...moveParts(
            svg,
            [0, 1],
            [{ opacity: 0, translate: '-46px 0' }],
            cutlery,
        ),
        ...moveParts(
            svg,
            [2, 3],
            [{ opacity: 0, translate: '46px 0' }],
            cutlery,
        ),
        ...FOOD.flatMap((index, order) =>
            moveParts(svg, [index], [{ transform: 'scale(0)' }], {
                delay: delay + 450 + order * 120,
                duration: 450,
                easing: Easing.Spring,
                origin: CENTRE,
            }),
        ),
        ...moveParts(svg, [10, 11, 12, 13], [{ opacity: 0 }], {
            delay: delay + 900,
            duration: 300,
        }),
    ];
}
