import { MOTION_QUERY } from './media';

interface Glide {
    animation: Animation;
    from: number;
    to: number;
}

const TIMING: KeyframeAnimationOptions = {
    duration: 220,
    easing: 'ease-in-out',
};
const LEAST = 0.5;
const INLINE = 'inline';
const COVER_CORNER = '0.4em';

const glides = new WeakMap<Element, Glide>();

function runningGlide(element: Element): Glide | null {
    const glide = glides.get(element);

    return glide?.animation.playState === 'running' ? glide : null;
}

export function glidingWidth(element: Element): number | null {
    const glide = runningGlide(element);
    if (!glide) {
        return null;
    }

    const progress = glide.animation.effect?.getComputedTiming().progress ?? 1;

    return glide.from + (glide.to - glide.from) * progress;
}

function isOnOneLine(element: Element): boolean {
    const [first, ...others] = element.getClientRects();

    return first !== undefined && others.every(({ top }) => top < first.bottom);
}

export function settledWidth(element: Element): number {
    const glide = runningGlide(element);
    if (glide) {
        return glide.to;
    }

    return isOnOneLine(element) ? element.getBoundingClientRect().width : 0;
}

function growing(style: CSSStyleDeclaration, difference: number): Keyframe[] {
    const margin = parseFloat(style.marginRight) || 0;
    const corner =
        style.display === INLINE ? COVER_CORNER : style.borderTopRightRadius;

    return [
        {
            clipPath: `inset(0 ${String(difference)}px 0 0 round ${corner})`,
            marginRight: `${String(margin - difference)}px`,
        },
        {
            clipPath: `inset(0 0 0 0 round ${corner})`,
            marginRight: `${String(margin)}px`,
        },
    ];
}

function shrinking(
    style: CSSStyleDeclaration,
    from: number,
    to: number,
): Keyframe[] {
    if (style.display !== INLINE) {
        return [
            { boxSizing: 'border-box', minWidth: `${String(from)}px` },
            { boxSizing: 'border-box', minWidth: `${String(to)}px` },
        ];
    }

    const padding = parseFloat(style.paddingRight) || 0;

    return [
        { paddingRight: `${String(padding + from - to)}px` },
        { paddingRight: `${String(padding)}px` },
    ];
}

export function widthOfWords(
    element: Element,
    values: readonly Element[],
): number {
    const width = settledWidth(element);
    const isGliding = runningGlide(element) !== null;

    return values.reduce(
        (rest, value) =>
            rest -
            ((isGliding ? null : glidingWidth(value)) ?? settledWidth(value)),
        width,
    );
}

function endGlide(element: Element): void {
    glides.get(element)?.animation.cancel();
    glides.delete(element);
}

export function glideWords(
    element: Element,
    values: readonly Element[],
    before: number,
): void {
    const shown = glidingWidth(element);
    const lag = shown === null ? 0 : shown - settledWidth(element);
    endGlide(element);
    const words = widthOfWords(element, values);
    if (before > 0 && words > 0) {
        glideWidth(element, settledWidth(element) + before - words + lag);
    }
}

export function glideWidth(element: Element, from: number): void {
    endGlide(element);
    const to = settledWidth(element);
    if (
        from === 0 ||
        to === 0 ||
        Math.abs(to - from) < LEAST ||
        !window.matchMedia(MOTION_QUERY).matches
    ) {
        return;
    }

    const style = getComputedStyle(element);
    const animation = element.animate(
        to > from ? growing(style, to - from) : shrinking(style, from, to),
        TIMING,
    );
    glides.set(element, { animation, from, to });
}

export function changeText(element: Element, text: string): void {
    if (element.textContent === text) {
        return;
    }

    const from = glidingWidth(element) ?? settledWidth(element);
    element.textContent = text;
    glideWidth(element, from);
}
