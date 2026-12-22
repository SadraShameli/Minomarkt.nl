import { ActiveMarker } from '~/scripts/components/active-marker';

const LIST_SELECTOR = '[data-mino-pager-list]';
const CURRENT_SELECTOR = '[aria-current="page"]';
const PAGE_ATTRIBUTE = 'data-mino-list-page';
const MARKER_CLASSES = {
    marked: 'mino-pager__list--marked',
    marker: 'mino-pager__marker',
    moving: 'mino-pager__marker--moving',
};

function visible(element: HTMLElement | null): HTMLElement | null {
    return element !== null && element.offsetWidth > 0 ? element : null;
}

export function currentPage(root: HTMLElement): string {
    return (
        root.querySelector(CURRENT_SELECTOR)?.getAttribute(PAGE_ATTRIBUTE) ?? ''
    );
}

export function markPage(root: HTMLElement, previousPage: string): void {
    const list = root.querySelector<HTMLElement>(LIST_SELECTOR);
    const current = visible(
        list?.querySelector<HTMLElement>(CURRENT_SELECTOR) ?? null,
    );
    if (!list || !current) {
        return;
    }

    const previous = visible(
        list.querySelector<HTMLElement>(
            `[${PAGE_ATTRIBUTE}="${CSS.escape(previousPage)}"]`,
        ),
    );
    const marker = new ActiveMarker(list, previous ?? current, MARKER_CLASSES);
    if (previous && previous !== current) {
        requestAnimationFrame(() => marker.moveTo(current));
    }
}
