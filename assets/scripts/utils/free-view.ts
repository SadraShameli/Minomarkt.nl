import {
    FIXED_BARS,
    HEADER_BAR,
    restingBox,
    sharesColumn,
} from '~/scripts/card-pile/room';

import { MOTION_QUERY } from './media';
import { keyboardHeight } from './visible-view';

interface FreeView {
    bottom: number;
    top: number;
}

const ROW = '.mino-field, .mino-checkbox, .form-row';
const GAP = 16;
const KEYBOARD_ARRIVES_MS = 1000;
const SCROLLING_MS = 450;
const MOST_CORRECTIONS = 3;
const OWN_SCROLLS = ['touchmove', 'wheel'] as const;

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

function correctAfterScroll(element: HTMLElement, corrections: number): void {
    const timer = window.setTimeout(() => {
        if (document.activeElement === element) {
            bringIntoFreeView(element, corrections);
        }
    }, SCROLLING_MS);
    for (const scroll of OWN_SCROLLS) {
        window.addEventListener(scroll, () => window.clearTimeout(timer), {
            once: true,
            passive: true,
            signal: AbortSignal.timeout(SCROLLING_MS),
        });
    }
}

export function freeView(column: DOMRect): FreeView {
    return {
        bottom:
            Math.min(
                window.innerHeight - keyboardHeight(),
                ...boxesOf(FIXED_BARS, column).map((bar) => bar.top),
            ) - GAP,
        top:
            Math.max(
                0,
                ...boxesOf(HEADER_BAR, column).map(({ bottom }) => bottom),
            ) + GAP,
    };
}

function bringIntoFreeView(
    element: HTMLElement,
    corrections = MOST_CORRECTIONS,
): void {
    const row = restingBox(rowWithBox(element));
    const { bottom, top } = freeView(row);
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
    if (corrections > 0) {
        correctAfterScroll(element, corrections - 1);
    }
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
