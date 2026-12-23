import {
    FIXED_BARS,
    HEADER_BAR,
    restingBox,
    sharesColumn,
} from '~/scripts/card-pile/room';

import { MOTION_QUERY } from './media';

const ROW = '.mino-field, .mino-checkbox, .form-row';
const GAP = 16;

function boxesOf(selector: string, column: DOMRect): DOMRect[] {
    return [...document.querySelectorAll<HTMLElement>(selector)]
        .map(restingBox)
        .filter((box) => sharesColumn(column, box));
}

export function bringIntoFreeView(element: HTMLElement): void {
    const row = (element.closest(ROW) ?? element).getBoundingClientRect();
    const top =
        Math.max(0, ...boxesOf(HEADER_BAR, row).map(({ bottom }) => bottom)) +
        GAP;
    const bottom =
        Math.min(
            window.innerHeight,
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
}
