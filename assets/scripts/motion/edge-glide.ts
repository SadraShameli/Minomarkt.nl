import { Easing, play, type Timing } from './timing';

const SHADOW_STEPS = 3;
export const GLIDE_TIMING: Timing = {
    duration: 460,
    easing: Easing.Glide,
};

interface EdgeGlide {
    after: readonly HTMLElement[];
    before: number;
    beneath?: HTMLElement;
}

function shrink(block: HTMLElement, distance: number): Animation {
    const { backgroundColor } = getComputedStyle(block);
    const shadows = (length: number): string =>
        Array.from(
            { length: SHADOW_STEPS },
            (_, step) =>
                `0 ${String((length * (step + 1)) / SHADOW_STEPS)}px 0 0 ${backgroundColor}`,
        ).join(', ');

    return play(
        block,
        [{ boxShadow: shadows(distance) }, { boxShadow: shadows(0) }],
        GLIDE_TIMING,
    );
}

function clipped(block: HTMLElement, from: number, to: number): Animation {
    const corner = getComputedStyle(block).borderBottomLeftRadius;
    const clip = (length: number): string =>
        `inset(0 0 ${String(length)}px 0 round 0 0 ${corner} ${corner})`;

    return play(
        block,
        [{ clipPath: clip(from) }, { clipPath: clip(to) }],
        GLIDE_TIMING,
    );
}

function painted(
    block: HTMLElement,
    beneath: HTMLElement,
    from: number,
    to: number,
): Animation {
    const { backgroundColor } = getComputedStyle(beneath);
    const shadow = (length: number): string =>
        `inset 0 ${String(-length)}px 0 0 ${backgroundColor}`;

    return play(
        block,
        [{ boxShadow: shadow(from) }, { boxShadow: shadow(to) }],
        GLIDE_TIMING,
    );
}

function grow(
    block: HTMLElement,
    from: number,
    to: number,
    beneath?: HTMLElement,
): Animation {
    return beneath
        ? painted(block, beneath, from, to)
        : clipped(block, from, to);
}

export function glideEdge(
    block: HTMLElement,
    { after, before, beneath }: EdgeGlide,
): Animation[] {
    const view = window.innerHeight;
    const now = block.getBoundingClientRect().bottom;
    const from = Math.min(before, view);
    const to = Math.min(now, view);
    if (from === to) {
        return [];
    }

    return [
        ...after.map((element) =>
            play(
                element,
                [
                    { translate: `0 ${String(from - now)}px` },
                    { translate: `0 ${String(to - now)}px` },
                ],
                GLIDE_TIMING,
            ),
        ),
        from > to
            ? shrink(block, from - now)
            : grow(block, now - from, now - to, beneath),
    ];
}

export function elementsAfter(element: Element): HTMLElement[] {
    const found: HTMLElement[] = [];
    let next = element.nextElementSibling;
    while (next instanceof HTMLElement) {
        found.push(next);
        next = next.nextElementSibling;
    }
    const footer = document.querySelector<HTMLElement>('[data-mino-footer]');

    return footer ? [...found, footer] : found;
}
