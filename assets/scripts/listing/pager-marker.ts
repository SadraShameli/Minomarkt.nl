import { ActiveMarker } from '~/scripts/components/active-marker';

const LIST_SELECTOR = '[data-mino-pager-list]';
const CURRENT_SELECTOR = '[aria-current="page"]';
const PAGE_ATTRIBUTE = 'data-mino-list-page';
const PAGE_SELECTOR = `a[${PAGE_ATTRIBUTE}]:not([${PAGE_ATTRIBUTE}=""])`;
const MARKER_CLASSES = {
    marked: 'mino-pager__list--marked',
    marker: 'mino-pager__marker',
    moving: 'mino-pager__marker--moving',
};

const markers = new WeakMap<HTMLElement, ActiveMarker>();
const served = new WeakMap<HTMLElement, HTMLElement>();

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
    const page = list?.querySelector<HTMLElement>(CURRENT_SELECTOR) ?? null;
    if (list && page) {
        served.set(list, page);
    }
    const current = visible(page);
    if (!list || !current) {
        return;
    }

    const previous = visible(
        list.querySelector<HTMLElement>(
            `[${PAGE_ATTRIBUTE}="${CSS.escape(previousPage)}"]`,
        ),
    );
    const marker = new ActiveMarker(list, previous ?? current, MARKER_CLASSES);
    markers.set(list, marker);
    if (previous && previous !== current) {
        requestAnimationFrame(() => marker.moveTo(current));
    }
}

function choosePage(list: HTMLElement, next: HTMLElement): void {
    const current = list.querySelector<HTMLElement>(CURRENT_SELECTOR);
    if (next === current) {
        return;
    }

    current?.removeAttribute('aria-current');
    next.setAttribute('aria-current', 'page');
    const shown = visible(next);
    if (shown) {
        markers.get(list)?.moveTo(shown);
    }
}

export function restorePage(root: HTMLElement): void {
    const list = root.querySelector<HTMLElement>(LIST_SELECTOR);
    const page = list ? served.get(list) : undefined;
    if (list && page) {
        choosePage(list, page);
    }
}

export function foreseePage(root: HTMLElement, url: URL): void {
    const list = root.querySelector<HTMLElement>(LIST_SELECTOR);
    const next = [
        ...(list?.querySelectorAll<HTMLAnchorElement>(PAGE_SELECTOR) ?? []),
    ].find(
        (link) => link.pathname === url.pathname && link.search === url.search,
    );
    if (list && next) {
        choosePage(list, next);
    }
}
