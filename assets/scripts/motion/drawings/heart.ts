import { moveWhole } from './parts';

const BEATS = [1, 1.16, 0.96, 1.12, 1, 1];

export function heart(svg: SVGSVGElement, delay: number): Animation {
    return moveWhole(
        svg,
        BEATS.map((beat) => ({ transform: `scale(${String(beat)})` })),
        { delay, duration: 1000, easing: 'ease-in-out' },
    );
}
