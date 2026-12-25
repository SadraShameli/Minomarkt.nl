import { BAR_GAP, restingBox } from '~/scripts/card-pile';

const MAIN = 'main';
const KEEPS_BAR = '[data-mino-bar-keeps]';
const CONTROL =
    'a, button, input, select, textarea, summary, label, .woocommerce-Price-amount, [data-mino-bar-clear]';
const HOLDING_BAR = '[data-mino-bar-holds]';
const ORDER_CONTROL =
    '[data-mino-quick-view], [data-mino-bundle-add], [data-mino-dish-add], [data-mino-step]';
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

function controlAt(
    own: HTMLElement,
    controls: string,
    x: number,
    y: number,
): Element | null {
    const front = document
        .elementsFromPoint(x, y)
        .find((element) => !own.contains(element) && element.closest(MAIN));
    const control = front?.closest(controls);

    return control && !control.closest(KEEPS_BAR) && !isInText(control)
        ? control
        : null;
}

export function hasControlIn(
    { bottom, left, right, top }: DOMRect,
    own: HTMLElement,
    controls = CONTROL,
    gap = BAR_GAP,
): boolean {
    const rows = pointsFrom(
        top - gap,
        Math.min(bottom + gap, window.innerHeight - 1),
    );
    const columns = pointsFrom(
        Math.max(0, left - gap),
        Math.min(right + gap, document.documentElement.clientWidth - 1),
    );

    return rows.some((y) =>
        columns.some((x) => controlAt(own, controls, x, y) !== null),
    );
}

export function coversControl(bar: HTMLElement): boolean {
    const box = restingBox(bar);

    return bar.matches(HOLDING_BAR)
        ? hasControlIn(box, bar, ORDER_CONTROL, 0)
        : hasControlIn(box, bar);
}
