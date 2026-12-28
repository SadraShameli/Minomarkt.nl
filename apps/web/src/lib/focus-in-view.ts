import { hasReducedMotion } from '~/components/motion/reduced';

import { HEADER, keyboardHeight, partsOf, sharesColumn } from './follow-page';
import { isShown } from './is-shown';

const BARS = '[data-messages-above="bar"]';
const ROW = '[data-slot="field"]';
const GAP = 16;
const KEYBOARD_ARRIVES_MS = 1000;
const SCROLLING_MS = 450;
const MOST_CORRECTIONS = 3;
const OWN_SCROLLS = ['touchmove', 'wheel'] as const;

function headerBottom(column: DOMRect): number {
    return Math.max(
        0,
        ...partsOf(
            HEADER,
            (header, box) =>
                isShown(header) && sharesColumn(box, column),
        ).map((header) => header.getBoundingClientRect().bottom),
    );
}

function heightOfBars(column: DOMRect): number {
    return Math.max(
        0,
        ...partsOf(
            BARS,
            (bar, box) => isShown(bar) && sharesColumn(box, column),
        ).map((bar) => window.innerHeight - bar.offsetTop),
    );
}

function correctLater(element: HTMLElement, corrections: number): void {
    const ended = new AbortController();
    const timer = window.setTimeout(() => {
        ended.abort();
        if (document.activeElement === element) {
            bringIntoView(element, corrections);
        }
    }, SCROLLING_MS);
    for (const scroll of OWN_SCROLLS) {
        window.addEventListener(
            scroll,
            () => {
                window.clearTimeout(timer);
                ended.abort();
            },
            { passive: true, signal: ended.signal },
        );
    }
}

function bringIntoView(
    element: HTMLElement,
    corrections = MOST_CORRECTIONS,
): void {
    const row = element.closest<HTMLElement>(ROW) ?? element;
    const box = row.getBoundingClientRect();
    const top = headerBottom(box) + GAP;
    const covered = Math.max(heightOfBars(box), keyboardHeight());
    const bottom = window.innerHeight - covered - GAP;
    if (box.top >= top && box.bottom <= bottom) {
        return;
    }
    const alignsTop = box.top < top || box.height > bottom - top;
    window.scrollBy({
        behavior: hasReducedMotion() ? 'instant' : 'smooth',
        top: alignsTop ? box.top - top : box.bottom - bottom,
    });
    if (corrections > 0) {
        correctLater(element, corrections - 1);
    }
}

export function focusInView(element: HTMLElement): void {
    element.focus({ preventScroll: true });
    window.requestAnimationFrame(() => {
        bringIntoView(element);
    });
    window.visualViewport?.addEventListener(
        'resize',
        () => {
            if (document.activeElement === element) {
                bringIntoView(element);
            }
        },
        { once: true, signal: AbortSignal.timeout(KEYBOARD_ARRIVES_MS) },
    );
}
