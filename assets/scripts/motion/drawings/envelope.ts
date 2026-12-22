import { moveParts } from './parts';

const LETTER = 1;
const LINES = 2;

export function envelope(svg: SVGSVGElement, delay: number): Animation[] {
    const rising = { delay: delay + 200, duration: 1000 };

    return [
        ...moveParts(
            svg,
            [LETTER],
            [
                { clipPath: 'inset(0 0 40px)', translate: '0 62px' },
                { clipPath: 'inset(0)', offset: 0.7, translate: '0 -8px' },
                { clipPath: 'inset(0)', translate: '0 0' },
            ],
            rising,
        ),
        ...moveParts(
            svg,
            [LINES],
            [
                { translate: '0 62px' },
                { offset: 0.7, translate: '0 -8px' },
                { translate: '0 0' },
            ],
            rising,
        ),
    ];
}
