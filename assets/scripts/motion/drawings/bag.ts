import { Easing } from '~/scripts/motion/timing';

import { moveParts, moveWhole } from './parts';

export function bag(svg: SVGSVGElement, delay: number): Animation[] {
    return [
        moveWhole(
            svg,
            [
                { transform: 'translateY(-37%)' },
                {
                    easing: 'ease-out',
                    offset: 0.45,
                    transform: 'scale(1.07, 0.9)',
                },
                { offset: 0.72, transform: 'scale(0.97, 1.04)' },
                { transform: 'none' },
            ],
            { delay, duration: 800, easing: Easing.Fall, origin: '50% 100%' },
        ),
        ...moveParts(
            svg,
            [6],
            [
                { opacity: 0, translate: '0 -34px' },
                { opacity: 1, translate: '0 0' },
            ],
            { delay: delay + 650, duration: 500 },
        ),
    ];
}
