import { moveWhole } from './parts';

export function pizza(svg: SVGSVGElement, delay: number): Animation {
    return moveWhole(svg, [{ transform: 'translateX(120%) rotate(200deg)' }], {
        delay,
        duration: 1700,
        easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    });
}
