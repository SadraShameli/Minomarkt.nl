import { Easing, play, type Timing, whenEnded } from '~/scripts/motion/timing';

interface PartTiming extends Timing {
    box?: 'fill-box' | 'view-box';
    origin?: string;
}

export const FLOOR = '50% 100%';
export const CENTRE = '50% 50%';

function part(svg: SVGSVGElement, index: number): SVGElement | null {
    const child = svg.children[index];

    return child instanceof SVGElement ? child : null;
}

export function moveWhole(
    svg: SVGSVGElement,
    keyframes: readonly Keyframe[],
    { origin, ...timing }: Omit<PartTiming, 'box'>,
): Animation[] {
    svg.style.transformOrigin = origin ?? '';
    const animation = play(svg, keyframes, timing);
    whenEnded(animation, () => {
        if (svg.getAnimations().length === 0) {
            svg.style.transformOrigin = '';
        }
    });

    return [animation];
}

export function movePart(
    element: SVGElement,
    keyframes: readonly Keyframe[],
    { box = 'fill-box', origin, ...timing }: PartTiming,
): Animation {
    const animation = play(element, keyframes, timing);
    if (origin !== undefined) {
        element.style.transformBox = box;
        element.style.transformOrigin = origin;
        whenEnded(animation, () => {
            element.style.transformBox = '';
            element.style.transformOrigin = '';
        });
    }

    return animation;
}

export function moveParts(
    svg: SVGSVGElement,
    indexes: readonly number[],
    keyframes: readonly Keyframe[],
    timing: PartTiming,
): Animation[] {
    return indexes.flatMap((index) => {
        const element = part(svg, index);

        return element ? [movePart(element, keyframes, timing)] : [];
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

export function rise(height: number): Keyframe[] {
    return [
        { opacity: 0, translate: `0 ${String(height)}px` },
        { offset: 0.3, opacity: 1 },
        { opacity: 1, translate: '0 0' },
    ];
}

export function riseWhole(
    svg: SVGSVGElement,
    delay: number,
    tilt = 0,
): Animation[] {
    return moveWhole(
        svg,
        [
            {
                opacity: 0,
                transform: `translateY(22%) rotate(${String(tilt)}deg) scale(0.9)`,
            },
            { offset: 0.3, opacity: 1 },
            { opacity: 1, transform: 'none' },
        ],
        { delay, duration: 800, origin: FLOOR },
    );
}

export function hop(
    svg: SVGSVGElement,
    { duration = 950, height = 16, tilt = 0 } = {},
): Animation[] {
    const pose = (up: number, turn: number, x: number, y: number): string =>
        `translateY(${String(-up)}%) rotate(${String(turn)}deg) scale(${String(x)}, ${String(y)})`;

    return moveWhole(
        svg,
        [
            { easing: 'ease-in-out', transform: pose(0, 0, 1, 1) },
            {
                easing: 'ease-out',
                offset: 0.2,
                transform: pose(0, -tilt, 1.05, 0.93),
            },
            {
                easing: 'ease-in',
                offset: 0.45,
                transform: pose(height, tilt, 0.98, 1.03),
            },
            {
                easing: 'ease-in-out',
                offset: 0.68,
                transform: pose(0, 0, 1.04, 0.95),
            },
            {
                easing: 'ease-in-out',
                offset: 0.85,
                transform: pose(0, 0, 0.99, 1.02),
            },
            { transform: pose(0, 0, 1, 1) },
        ],
        { duration, easing: 'linear', origin: FLOOR },
    );
}

export function sway(
    svg: SVGSVGElement,
    turns: readonly number[],
    timing: Omit<PartTiming, 'box'>,
): Animation[] {
    return moveWhole(
        svg,
        [0, ...turns, 0].map((turn) => ({
            easing: 'ease-in-out',
            transform: `rotate(${String(turn)}deg)`,
        })),
        { easing: 'linear', ...timing },
    );
}

export function lift(x: number, y: number): Keyframe[] {
    const at = (part: number): string =>
        `${String(x * part)}px ${String(y * part)}px`;

    return [
        { easing: 'ease-in-out', translate: at(0) },
        { easing: 'ease-in-out', offset: 0.42, translate: at(1) },
        { easing: 'ease-in-out', offset: 0.74, translate: at(-0.08) },
        { translate: at(0) },
    ];
}

export function liftLayers(
    svg: SVGSVGElement,
    layers: readonly (readonly number[])[],
    step: number,
): Animation[] {
    return layers.flatMap((indexes, order) =>
        moveParts(svg, indexes, lift(0, -step * order), {
            duration: 1000,
            easing: 'linear',
        }),
    );
}
