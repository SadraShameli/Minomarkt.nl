import { moveWhole } from './parts';

export function coin(svg: SVGSVGElement, delay: number): Animation {
    return moveWhole(
        svg,
        [
            {
                transform:
                    'perspective(600px) rotateY(-540deg) translateY(-40px)',
            },
            { transform: 'none' },
        ],
        { delay, duration: 1300 },
    );
}
