import { type Turn, waitsOf } from './timing';

export function isBeyondScreen(element: Element): boolean {
    const { height, left, right, top } = element.getBoundingClientRect();
    const { direction, transform } = getComputedStyle(element);
    const { m42: lowered } = new DOMMatrixReadOnly(transform);
    const isBeside =
        direction === 'rtl' ? right <= 0 : left >= window.innerWidth;

    return height > 0 && (isBeside || top - lowered >= window.innerHeight);
}

export interface EnteringPart extends Turn {
    readonly element: Element;
    readonly enter: (wait: number) => void;
}

const entering = new Set<EnteringPart>();
let frame = 0;
let openingEndsAt = 0;

function inDocumentOrder(first: EnteringPart, second: EnteringPart): number {
    return first.element.compareDocumentPosition(second.element) &
        Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1;
}

function enterTogether(): void {
    frame = 0;
    const parts = [...entering].toSorted(inDocumentOrder);
    entering.clear();
    const waits = waitsOf(parts, openingEndsAt - performance.now());
    for (const [index, { enter }] of parts.entries()) {
        enter(waits[index] ?? 0);
    }
}

export function enterInTurn(part: EnteringPart): () => void {
    entering.add(part);
    frame ||= requestAnimationFrame(enterTogether);

    return () => {
        entering.delete(part);
    };
}

export function waitForOpening(duration: number): void {
    openingEndsAt = Math.max(openingEndsAt, performance.now() + duration);
}
