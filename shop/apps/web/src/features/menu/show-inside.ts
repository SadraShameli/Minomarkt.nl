import { hasReducedMotion } from '~/components/motion/reduced';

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

export function showInside(chosen: HTMLElement, isSmooth: boolean): void {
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
            behavior:
                isSmooth && !hasReducedMotion() ? 'smooth' : 'instant',
            left: own.left - room.left - (room.width - own.width) / 2,
            top: own.top - room.top - (room.height - own.height) / 2,
        });
    }
}
