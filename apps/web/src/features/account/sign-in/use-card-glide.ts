import { type RefObject, useEffect } from 'react';

import { play } from '~/components/motion/effects';
import { hasReducedMotion } from '~/components/motion/reduced';
import { pixelsOf } from '~/lib/pixels-of';

export const CARD_BOX_MARK = 'data-card-box';
export const CARD_PART_MARK = 'data-card-part';

interface Look {
    readonly bottom: number;
    readonly parts: ReadonlyMap<HTMLElement, number>;
    readonly top: number;
}

const GLIDE = 'card-glide';
const MOVE = { delay: 0, duration: 420 } as const;

function topOf(element: HTMLElement): number {
    const { offsetParent, offsetTop } = element;
    return offsetParent instanceof HTMLElement
        ? offsetTop + topOf(offsetParent)
        : offsetTop;
}

function lookOf(card: HTMLElement): Look {
    const parts = card.querySelectorAll<HTMLElement>(`[${CARD_PART_MARK}]`);
    const top = topOf(card);
    return {
        bottom: top + card.offsetHeight,
        parts: new Map([...parts].map((part) => [part, topOf(part)])),
        top,
    };
}

function shiftOf(part: Element): number {
    const [, down = '0px'] = getComputedStyle(part).translate.split(' ');
    return pixelsOf(down);
}

function stopGlide(element: Element): void {
    for (const movement of element.getAnimations()) {
        if (movement.id === GLIDE) {
            movement.cancel();
        }
    }
}

function glideBox(box: Element, before: Look, after: Look): void {
    const { bottom, top } = getComputedStyle(box);
    const above = before.top - after.top + pixelsOf(top);
    const below = after.bottom - before.bottom + pixelsOf(bottom);
    stopGlide(box);
    play(
        box,
        [{ inset: `${above}px 0px ${below}px` }, { inset: '0px' }],
        MOVE,
    ).id = GLIDE;
}

function glideParts(before: Look, after: Look): void {
    for (const [part, top] of after.parts) {
        const earlier = before.parts.get(part);
        const shift = shiftOf(part);
        stopGlide(part);
        const from = earlier === undefined ? 0 : earlier + shift - top;
        if (from !== 0) {
            play(part, [{ translate: `0px ${from}px` }, {}], MOVE).id = GLIDE;
        }
    }
}

export function useCardGlide(place: RefObject<HTMLElement | null>): void {
    useEffect(() => {
        const card = place.current;
        const box = card?.querySelector(`[${CARD_BOX_MARK}]`);
        if (!card || !box) {
            return undefined;
        }
        let before = lookOf(card);
        const followScreen = () => {
            before = lookOf(card);
        };
        const sizes = new ResizeObserver(() => {
            const after = lookOf(card);
            const heightBefore = before.bottom - before.top;
            const heightAfter = after.bottom - after.top;
            if (heightBefore !== heightAfter && !hasReducedMotion()) {
                glideBox(box, before, after);
                glideParts(before, after);
            }
            before = after;
        });
        sizes.observe(card);
        sizes.observe(document.body);
        window.addEventListener('resize', followScreen);
        return () => {
            sizes.disconnect();
            window.removeEventListener('resize', followScreen);
        };
    }, [place]);
}
