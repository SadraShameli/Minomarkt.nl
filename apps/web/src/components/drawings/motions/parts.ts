import { Easing } from '~/components/motion/timing';

interface Timing {
    readonly delay?: number;
    readonly duration?: number;
    readonly easing?: Easing | string | undefined;
    readonly fill?: FillMode;
    readonly iterations?: number;
}

interface WholeTiming extends Timing {
    readonly origin?: string;
}

interface PartTiming extends WholeTiming {
    readonly box?: 'fill-box' | 'view-box';
}

interface Hop {
    readonly duration?: number;
    readonly height?: number;
    readonly tilt?: number;
}

export const CENTRE = '50% 50%';
export const FLOOR = '50% 100%';

export const GROW: readonly Keyframe[] = [
    { opacity: 0, transform: 'scale(0.4)' },
    { offset: 0.4, opacity: 1 },
    { opacity: 1, transform: 'none' },
];

const USUAL_TIME = 600;

function play(
    element: Element,
    keyframes: readonly Keyframe[],
    { easing = Easing.Soft, ...timing }: Timing,
): Animation {
    return element.animate(
        keyframes.length === 1 ? [...keyframes, {}] : [...keyframes],
        {
            duration: USUAL_TIME,
            easing:
                typeof easing === 'string'
                    ? easing
                    : `cubic-bezier(${easing.join(', ')})`,
            fill: 'backwards',
            ...timing,
        },
    );
}

export function whenEnded(animation: Animation, tidyUp: () => void): void {
    animation.finished.then(tidyUp, tidyUp);
}

export function partsOf(drawing: SVGSVGElement, name: string): SVGElement[] {
    return [
        ...drawing.querySelectorAll<SVGElement>(
            `[data-part="${CSS.escape(name)}"]`,
        ),
    ];
}

export function moveWhole(
    drawing: SVGSVGElement,
    keyframes: readonly Keyframe[],
    { origin, ...timing }: WholeTiming,
): Animation[] {
    drawing.style.transformOrigin = origin ?? '';
    const animation = play(drawing, keyframes, timing);
    whenEnded(animation, () => {
        if (drawing.getAnimations().length === 0) {
            drawing.style.transformOrigin = '';
        }
    });

    return [animation];
}

export function movePart(
    part: SVGElement,
    keyframes: readonly Keyframe[],
    { box = 'fill-box', origin, ...timing }: PartTiming,
): Animation {
    const animation = play(part, keyframes, timing);
    if (origin !== undefined) {
        part.style.transformBox = box;
        part.style.transformOrigin = origin;
        whenEnded(animation, () => {
            part.style.transformBox = '';
            part.style.transformOrigin = '';
        });
    }

    return animation;
}

export function moveParts(
    drawing: SVGSVGElement,
    name: string,
    keyframes: readonly Keyframe[],
    timing: PartTiming,
): Animation[] {
    return partsOf(drawing, name).map((part) =>
        movePart(part, keyframes, timing),
    );
}

export function drawLine(
    drawing: SVGSVGElement,
    name: string,
    timing: Timing,
): Animation[] {
    return partsOf(drawing, name).map((line) => {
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

        return animation;
    });
}

export function rise(height: number): Keyframe[] {
    return [
        { opacity: 0, translate: `0 ${height}px` },
        { offset: 0.3, opacity: 1 },
        { opacity: 1, translate: '0 0' },
    ];
}

export function riseWhole(
    drawing: SVGSVGElement,
    delay: number,
    tilt = 0,
): Animation[] {
    return moveWhole(
        drawing,
        [
            {
                opacity: 0,
                transform: `translateY(22%) rotate(${tilt}deg) scale(0.9)`,
            },
            { offset: 0.3, opacity: 1 },
            { opacity: 1, transform: 'none' },
        ],
        { delay, duration: 800, origin: FLOOR },
    );
}

export function hop(
    drawing: SVGSVGElement,
    { duration = 950, height = 16, tilt = 0 }: Hop = {},
): Animation[] {
    const pose = (up: number, turn: number, x: number, y: number): string =>
        `translateY(${-up}%) rotate(${turn}deg) scale(${x}, ${y})`;

    return moveWhole(
        drawing,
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
    drawing: SVGSVGElement,
    turns: readonly number[],
    timing: WholeTiming,
): Animation[] {
    return moveWhole(
        drawing,
        [0, ...turns, 0].map((turn) => ({
            easing: 'ease-in-out',
            transform: `rotate(${turn}deg)`,
        })),
        { easing: 'linear', ...timing },
    );
}

export function lift(x: number, y: number): Keyframe[] {
    const at = (share: number): string => `${x * share}px ${y * share}px`;

    return [
        { easing: 'ease-in-out', translate: at(0) },
        { easing: 'ease-in-out', offset: 0.42, translate: at(1) },
        { easing: 'ease-in-out', offset: 0.74, translate: at(-0.08) },
        { translate: at(0) },
    ];
}

export function liftLayers(
    layers: readonly (readonly SVGElement[])[],
    step: number,
): Animation[] {
    return layers.flatMap((layer, order) =>
        layer.map((part) =>
            movePart(part, lift(0, -step * order), {
                duration: 1000,
                easing: 'linear',
            }),
        ),
    );
}

export function liftCover(drawing: SVGSVGElement): Animation[] {
    return moveParts(
        drawing,
        'cover',
        [
            { easing: 'ease-in-out', translate: '0 0' },
            { offset: 0.35, translate: '8px -30px' },
            { easing: 'ease-in-out', offset: 0.55, translate: '8px -30px' },
            { translate: '0 0' },
        ],
        { duration: 1400, easing: 'linear' },
    );
}
