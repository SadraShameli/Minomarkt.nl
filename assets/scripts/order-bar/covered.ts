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

interface Lift {
    readonly most: number;
    readonly step: number;
}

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

function columnsOf({ left, right }: DOMRect, gap: number): number[] {
    return pointsFrom(
        Math.max(0, left - gap),
        Math.min(right + gap, document.documentElement.clientWidth - 1),
    );
}

function hasControlIn(
    box: DOMRect,
    own: HTMLElement,
    controls = CONTROL,
    gap = BAR_GAP,
): boolean {
    const rows = pointsFrom(
        box.top - gap,
        Math.min(box.bottom + gap, window.innerHeight - 1),
    );
    const columns = columnsOf(box, gap);

    return rows.some((y) =>
        columns.some((x) => controlAt(own, controls, x, y) !== null),
    );
}

export function liftClearOfControls(
    box: DOMRect,
    own: HTMLElement,
    { most, step }: Lift,
): number {
    const columns = columnsOf(box, BAR_GAP);
    const lowest = Math.min(box.bottom + BAR_GAP, window.innerHeight - 1);
    let lift = 0;
    let y = lowest;
    let isClear = false;
    while (!isClear) {
        if (columns.some((x) => controlAt(own, CONTROL, x, y) !== null)) {
            while (box.bottom + BAR_GAP - lift >= y) {
                lift += step;
            }
            if (lift > most) {
                return 0;
            }
            y = box.bottom + BAR_GAP - lift;
        } else {
            const highest = box.top - BAR_GAP - lift;
            isClear = y <= highest;
            y = Math.max(y - STEP, highest);
        }
    }

    return lift;
}

export function coversControl(bar: HTMLElement): boolean {
    const box = restingBox(bar);

    return bar.matches(HOLDING_BAR)
        ? hasControlIn(box, bar, ORDER_CONTROL, 0)
        : hasControlIn(box, bar);
}
