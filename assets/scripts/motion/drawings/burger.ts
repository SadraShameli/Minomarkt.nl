import { Easing } from '~/scripts/motion/timing';

import { fall, moveParts } from './parts';

const LAYERS = [0, 1, 2, 3, 4, 5, 6];

export function burger(svg: SVGSVGElement, delay: number): Animation[] {
    return LAYERS.flatMap((layer) =>
        moveParts(svg, [layer], fall(150), {
            delay: delay + layer * 110,
            duration: 620,
            easing: Easing.Spring,
        }),
    );
}
