import { Easing, play } from '~/scripts/motion/timing';

const SLICE = '.mino-points-pizza__slice';

export function pointsPizza(svg: SVGSVGElement, delay: number): Animation[] {
    return [...svg.querySelectorAll<SVGGElement>(SLICE)].map((slice, order) => {
        const x = slice.style.getPropertyValue('--slice-x');
        const y = slice.style.getPropertyValue('--slice-y');

        return play(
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
        );
    });
}
