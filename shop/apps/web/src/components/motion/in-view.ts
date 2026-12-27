import { useInView } from 'motion/react';
import type { RefObject } from 'react';

import { type Turn, waitsOf } from './timing';

export const EntranceStart = {
    AtEdge: 'at-edge',
    Inside: 'inside',
} as const;

export type EntranceStart = (typeof EntranceStart)[keyof typeof EntranceStart];

const START_MARGINS = {
    [EntranceStart.AtEdge]: '0px 0px 0px 0px',
    [EntranceStart.Inside]: '0px 0px -9% 0px',
} as const;

export interface PartInView {
    readonly hasReachedStart: boolean;
    readonly isOnScreen: boolean;
}

export function usePartInView(
    part: RefObject<Element | null>,
    start: EntranceStart,
): PartInView {
    const isOnScreen = useInView(part);
    const hasReachedStart = useInView(part, { margin: START_MARGINS[start] });

    return { hasReachedStart, isOnScreen };
}

export function isBelowScreen(element: Element): boolean {
    const { height, top } = element.getBoundingClientRect();
    const { m42: lowered } = new DOMMatrixReadOnly(
        getComputedStyle(element).transform,
    );

    return height > 0 && top - lowered >= window.innerHeight;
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
