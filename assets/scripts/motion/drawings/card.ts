import { drawLine, moveParts, moveWhole } from './parts';

export function card(svg: SVGSVGElement, delay: number): Animation[] {
    return [
        moveWhole(
            svg,
            [
                { transform: 'perspective(600px) rotateY(85deg)' },
                { transform: 'none' },
            ],
            { delay, duration: 800 },
        ),
        ...moveParts(svg, [5], [{ opacity: 0, translate: '0 24px' }], {
            delay: delay + 450,
            duration: 500,
        }),
        ...moveParts(svg, [4], [{ opacity: 0, translate: '0 18px' }], {
            delay: delay + 540,
            duration: 500,
        }),
        ...drawLine(svg, 6, { delay: delay + 600, duration: 700 }),
    ];
}
