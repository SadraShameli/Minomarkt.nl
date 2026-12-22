import { moveWhole } from './parts';

const BEATS = [0.9, 1.08, 0.97, 1.06, 1];

export function heartPizza(svg: SVGSVGElement, delay: number): Animation {
    return moveWhole(
        svg,
        BEATS.map((beat) => ({ transform: `scale(${String(beat)})` })),
        { delay: delay + 150, duration: 1100, easing: 'ease-in-out' },
    );
}
