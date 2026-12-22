import { Easing, play, type Timing, whenEnded } from '~/scripts/motion/timing';

interface PartTiming extends Timing {
    origin?: string;
}

const FLOOR = '50% 100%';
export const CENTRE = '50% 50%';

function part(svg: SVGSVGElement, index: number): SVGElement | null {
    const child = svg.children[index];

    return child instanceof SVGElement ? child : null;
}

export function moveWhole(
    svg: SVGSVGElement,
    keyframes: readonly Keyframe[],
    { origin, ...timing }: PartTiming,
): Animation {
    svg.style.transformOrigin = origin ?? '';
    const animation = play(svg, keyframes, timing);
    whenEnded(animation, () => {
        svg.style.transformOrigin = '';
    });

    return animation;
}

export function moveParts(
    svg: SVGSVGElement,
    indexes: readonly number[],
    keyframes: readonly Keyframe[],
    { origin = FLOOR, ...timing }: PartTiming,
): Animation[] {
    return indexes.flatMap((index) => {
        const element = part(svg, index);
        if (!element) {
            return [];
        }

        element.style.transformBox = 'fill-box';
        element.style.transformOrigin = origin;
        const animation = play(element, keyframes, timing);
        whenEnded(animation, () => {
            element.style.transformBox = '';
            element.style.transformOrigin = '';
        });

        return [animation];
    });
}

export function drawLine(
    svg: SVGSVGElement,
    index: number,
    timing: Timing,
): Animation[] {
    const line = part(svg, index);
    if (!line) {
        return [];
    }

    line.setAttribute('pathLength', '1');
    const animation = play(
        line,
        [
            { opacity: 0, strokeDasharray: '0 1' },
            { offset: 0.02, opacity: 1, strokeDasharray: '0.02 1' },
            { opacity: 1, strokeDasharray: '1 1' },
        ],
        { easing: Easing.Glide, ...timing },
    );
    whenEnded(animation, () => {
        line.removeAttribute('pathLength');
    });

    return [animation];
}

export function fall(height: number): Keyframe[] {
    return [
        { opacity: 0, translate: `0 ${String(-height)}px` },
        { offset: 0.3, opacity: 1 },
        { opacity: 1, translate: '0 0' },
    ];
}
