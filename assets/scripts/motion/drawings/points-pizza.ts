import { Easing, play } from '~/scripts/motion/timing';

import type { Drawing } from './drawing';

const SLICE = '.mino-points-pizza__slice';
const LIFT = 0.22;

const slicesOf = (
    svg: SVGSVGElement,
): { slice: SVGGElement; x: string; y: string }[] =>
    [...svg.querySelectorAll<SVGGElement>(SLICE)].map((slice) => ({
        slice,
        x: slice.style.getPropertyValue('--slice-x'),
        y: slice.style.getPropertyValue('--slice-y'),
    }));

export const pointsPizza: Drawing = {
    enter: (svg, delay) =>
        slicesOf(svg).map(({ slice, x, y }, order) =>
            play(
                slice,
                [
                    { opacity: 0, translate: `${x} ${y}` },
                    { opacity: 1, translate: '0 0' },
                ],
                {
                    delay: delay + 200 + order * 130,
                    duration: 620,
                    easing: Easing.Spring,
                },
            ),
        ),
    hover: (svg) =>
        slicesOf(svg).map(({ slice, x, y }, order) =>
            play(
                slice,
                [0, LIFT, 0].map((part) => ({
                    easing: 'ease-in-out',
                    translate: `calc(${x} * ${String(part)}) calc(${y} * ${String(part)})`,
                })),
                { delay: order * 70, duration: 700, easing: 'linear' },
            ),
        ),
};
