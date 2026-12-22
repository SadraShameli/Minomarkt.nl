import { Easing } from '~/scripts/motion/timing';

import { fall, moveParts } from './parts';

export function house(svg: SVGSVGElement, delay: number): Animation[] {
    return [
        ...moveParts(svg, [2, 3], fall(60), {
            delay: delay + 150,
            duration: 650,
            easing: Easing.Spring,
        }),
        ...moveParts(svg, [6, 7], [{ opacity: 0.15 }, { opacity: 1 }], {
            delay: delay + 800,
            duration: 500,
            easing: 'steps(2)',
        }),
        ...moveParts(svg, [4, 5], [{ transform: 'scaleX(0.2)' }], {
            delay: delay + 600,
            origin: '0 50%',
        }),
    ];
}
