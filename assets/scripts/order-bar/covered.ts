import { BAR_GAP } from '~/scripts/card-pile';

const MAIN = 'main';
const KEEPS_BAR = '[data-mino-bar-keeps]';
const CONTROL =
    'a, button, input, select, textarea, summary, label, .woocommerce-Price-amount, [data-mino-bar-clear]';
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

function controlAt(own: HTMLElement, x: number, y: number): Element | null {
    const front = document
        .elementsFromPoint(x, y)
        .find((element) => !own.contains(element) && element.closest(MAIN));
    const control = front?.closest(CONTROL);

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
        if (columns.some((x) => controlAt(own, x, y) !== null)) {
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
