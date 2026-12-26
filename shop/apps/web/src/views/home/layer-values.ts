export interface LayerShape {
    readonly corner: number;
    readonly gap: number;
    readonly shrinkFirst: number;
    readonly shrinkNext: number;
}

export interface LayerBox {
    readonly bottom: number;
    readonly height: number;
    readonly panelTop: number;
    readonly top: number;
}

export interface LayerLook {
    readonly corner: number;
    readonly cut: number;
    readonly opacity: number;
}

interface Stack {
    readonly boxes: readonly LayerBox[];
    readonly full: number;
    readonly shape: LayerShape;
    readonly viewport: number;
}

export interface PartPlace {
    readonly edge: number;
    readonly height: number;
    readonly isLate: boolean;
    readonly top: number;
    readonly viewport: number;
}

export const COMPUTER_SHAPE: LayerShape = {
    corner: 44,
    gap: 30,
    shrinkFirst: 0,
    shrinkNext: 0,
};

export const PHONE_SHAPE: LayerShape = {
    corner: 28,
    gap: 20,
    shrinkFirst: 41,
    shrinkNext: 52,
};

const LIFT_START = 0.3;
const FADE_DISTANCE = 110;
const FADE_OFFSET = 4;
const NEARLY = 1;
const ENTER_RATIO = 0.5;
const ENTER_DEPTH = 24;
const LATE_EDGE = 0.2;

export function clamp(value: number, low = 0, high = 1): number {
    return Math.min(high, Math.max(low, value));
}

export function currentLayer({
    boxes,
    viewport,
}: Pick<Stack, 'boxes' | 'viewport'>): number {
    const found = boxes.findIndex(
        ({ bottom }) => bottom > viewport * LIFT_START,
    );

    return found === -1 ? boxes.length - 1 : found;
}

export function layerLooks({
    boxes,
    full,
    shape,
    viewport,
}: Stack): LayerLook[] {
    const last = boxes.length - 1;
    const current = currentLayer({ boxes, viewport });

    return boxes.map((box, place) => {
        const above = boxes[place - 1]?.bottom ?? 0;
        const isNext = place === current + 1 && box.top <= NEARLY;
        const isBelow = place === last && box.panelTop >= above - NEARLY;
        const fade = isNext
            ? clamp((viewport - above - FADE_OFFSET) / FADE_DISTANCE)
            : 0;
        const opacity = place <= current || isBelow ? 1 : fade;
        if (place === last) {
            return { corner: 0, cut: 0, opacity };
        }

        const lift = clamp(1 - above / (viewport * LIFT_START));
        const covered =
            box.height <= full + NEARLY ? Math.max(0, full - viewport) : 0;
        const lowered = place === 0 ? Math.max(0, box.panelTop) : 0;
        const shrink = clamp(
            full - box.bottom,
            0,
            place === 0 ? shape.shrinkFirst : shape.shrinkNext,
        );

        return {
            corner: lift * shape.corner,
            cut: lift * (shape.gap + covered + lowered + shrink),
            opacity,
        };
    });
}

export function isPartRevealed({
    edge,
    height,
    isLate,
    top,
    viewport,
}: PartPlace): boolean | null {
    const bottom = top + height;
    const visible = Math.min(bottom, viewport) - Math.max(top, edge);
    const isTooEarly = isLate && edge > viewport * LATE_EDGE;
    if (
        (!isTooEarly &&
            visible > Math.min(height * ENTER_RATIO, ENTER_DEPTH)) ||
        (edge === 0 && bottom <= 0)
    ) {
        return true;
    }

    return bottom < edge || top > viewport ? false : null;
}

export function placeForFocus({
    free,
    origin,
    release,
    resting,
    scrolled,
    target,
}: {
    readonly free: { readonly bottom: number; readonly top: number };
    readonly origin: number;
    readonly release: number;
    readonly resting: number;
    readonly scrolled: number;
    readonly target: { readonly bottom: number; readonly top: number };
}): number {
    const lowest = Math.max(0, target.bottom - origin - free.bottom);
    const highest = Math.max(lowest, target.top - origin - free.top);

    return clamp(
        scrolled,
        lowest > 0 ? release + lowest : resting,
        release + highest,
    );
}
