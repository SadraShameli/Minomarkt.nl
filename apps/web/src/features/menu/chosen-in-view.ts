import { useEffect, useRef } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';

export const GLIDES_FROM =
    'supports-[anchor-scope:--chosen]:[anchor-name:--chosen]';

export const GLIDE_AREA = 'relative isolate [anchor-scope:--chosen]';

export const GLIDING_MARKER =
    'absolute top-[anchor(top)] left-[anchor(left)] -z-1 hidden h-[anchor-size(height)] w-[anchor-size(width)] transition-[left,top,width,height] duration-450 ease-soft [position-anchor:--chosen] motion-reduce:transition-none supports-[anchor-scope:--chosen]:block';

const CHOSEN = '[aria-current]';

function scrollParent(element: HTMLElement): HTMLElement | null {
    let parent = element.parentElement;
    while (
        parent &&
        !/auto|scroll/.test(getComputedStyle(parent).overflowY) &&
        !/auto|scroll/.test(getComputedStyle(parent).overflowX)
    ) {
        parent = parent.parentElement;
    }
    return parent;
}

function showInside(chosen: HTMLElement, isSmooth: boolean): void {
    const view = scrollParent(chosen);
    if (!view || view === document.documentElement || view === document.body) {
        return;
    }
    const own = chosen.getBoundingClientRect();
    const room = view.getBoundingClientRect();
    const isCut =
        own.top < room.top ||
        own.bottom > room.bottom ||
        own.left < room.left ||
        own.right > room.right;
    if (isCut) {
        view.scrollBy({
            behavior: isSmooth && !hasReducedMotion() ? 'smooth' : 'instant',
            left: own.left - room.left - (room.width - own.width) / 2,
            top: own.top - room.top - (room.height - own.height) / 2,
        });
    }
}

export function useChosenInView(chosen: string | null) {
    const list = useRef<HTMLUListElement>(null);
    const hasShown = useRef(false);

    useEffect(() => {
        const element = list.current?.querySelector<HTMLElement>(CHOSEN);
        if (element) {
            showInside(element, hasShown.current);
        }
        hasShown.current = true;
    }, [chosen]);

    return list;
}
