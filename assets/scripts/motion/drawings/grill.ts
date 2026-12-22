import { CENTRE, moveParts } from './parts';

const TURNS = 6;

export function grill(
    svg: SVGSVGElement,
    delay: number,
    isLooping: boolean,
): Animation[] {
    const turning = {
        delay,
        direction: 'alternate',
        duration: 460,
        easing: 'ease-in-out',
        iterations: isLooping ? Infinity : TURNS,
        origin: CENTRE,
    } as const;

    return [
        ...moveParts(
            svg,
            [5],
            [{ translate: '-9px 0' }, { translate: '9px 0' }],
            turning,
        ),
        ...moveParts(
            svg,
            [3, 4],
            [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.94)' }],
            turning,
        ),
    ];
}
