import {
    FIXED_BARS,
    HEADER_BAR,
    restingBox,
    sharesColumn,
} from '~/scripts/card-pile/room';

import { MOTION_QUERY } from './media';
import { keyboardHeight } from './visible-view';

const ROW = '.mino-field, .mino-checkbox, .form-row';
const GAP = 16;
const KEYBOARD_ARRIVES_MS = 1000;

function boxesOf(selector: string, column: DOMRect): DOMRect[] {
    return [...document.querySelectorAll<HTMLElement>(selector)]
        .map(restingBox)
        .filter((box) => sharesColumn(column, box));
}

function rowWithBox(element: HTMLElement): HTMLElement {
    let row = element.closest<HTMLElement>(ROW) ?? element;
    while (row.getClientRects().length === 0 && row.parentElement) {
        row = row.parentElement;
    }

    return row;
}

function bringIntoFreeView(element: HTMLElement): void {
    const row = restingBox(rowWithBox(element));
    const top =
        Math.max(0, ...boxesOf(HEADER_BAR, row).map(({ bottom }) => bottom)) +
        GAP;
    const bottom =
        Math.min(
            window.innerHeight - keyboardHeight(),
            ...boxesOf(FIXED_BARS, row).map((bar) => bar.top),
        ) - GAP;
    if (row.top >= top && row.bottom <= bottom) {
        return;
    }

    const isAbove = row.top < top || row.height > bottom - top;
    window.scrollBy({
        behavior: window.matchMedia(MOTION_QUERY).matches
            ? 'smooth'
            : 'instant',
        top: isAbove ? row.top - top : row.bottom - bottom,
    });
}

export function focusInFreeView(element: HTMLElement): void {
    element.focus({ preventScroll: true });
    bringIntoFreeView(element);
    window.visualViewport?.addEventListener(
        'resize',
        () => {
            if (document.activeElement === element) {
                bringIntoFreeView(element);
            }
        },
        { once: true, signal: AbortSignal.timeout(KEYBOARD_ARRIVES_MS) },
    );
}
