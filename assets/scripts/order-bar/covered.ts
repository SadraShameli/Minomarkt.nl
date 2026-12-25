import { BAR_GAP, restingBox } from '~/scripts/card-pile';

const MAIN = 'main';
const KEEPS_BAR = '[data-mino-bar-keeps]';
const CONTROL =
    'a, button, input, select, textarea, summary, label, .woocommerce-Price-amount, [data-mino-bar-clear]';
const PICTURE = 'img, picture';
const STEP = 18;

function isInText(control: Element): boolean {
    return (
        control instanceof HTMLAnchorElement &&
        (getComputedStyle(control).display === 'inline' ||
            control.querySelector(PICTURE) !== null)
    );
}

function pointsFrom(start: number, end: number): number[] {
    const steps = Math.max(1, Math.ceil((end - start) / STEP));

    return Array.from(
        { length: steps + 1 },
        (_, step) => start + ((end - start) * step) / steps,
    );
}

function controlAt(own: HTMLElement, x: number, y: number): Element | null {
    const front = document
        .elementsFromPoint(x, y)
        .find((element) => !own.contains(element) && element.closest(MAIN));
    const control = front?.closest(CONTROL);

    return control && !control.closest(KEEPS_BAR) && !isInText(control)
        ? control
        : null;
}

export function hasControlIn(
    { bottom, left, right, top }: DOMRect,
    own: HTMLElement,
): boolean {
    const rows = pointsFrom(
        top - BAR_GAP,
        Math.min(bottom + BAR_GAP, window.innerHeight - 1),
    );
    const columns = pointsFrom(
        Math.max(0, left - BAR_GAP),
        Math.min(right + BAR_GAP, document.documentElement.clientWidth - 1),
    );

    return rows.some((y) => columns.some((x) => controlAt(own, x, y) !== null));
}

export function coversControl(bar: HTMLElement): boolean {
    return hasControlIn(restingBox(bar), bar);
}
