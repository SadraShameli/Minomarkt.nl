import { ActiveMarker } from '~/scripts/components/active-marker';
import { DESKTOP_QUERY } from '~/scripts/utils';

const STORAGE_KEY = 'mino_account_tab';
const ACTIVE = '.is-active';
const ITEM = 'a';
const ICON = '.mino-account__navigation-icon';
const MARKER_CLASSES = {
    marked: 'mino-account__marked',
    marker: 'mino-account__marker',
    moving: 'mino-account__marker--moving',
};

function markedPart(item: HTMLElement): HTMLElement {
    const icon = item.querySelector<HTMLElement>(ICON);

    return icon !== null && icon.offsetWidth > 0 ? icon : item;
}

function previousItem(list: HTMLElement): HTMLElement | undefined {
    const previous = sessionStorage.getItem(`${STORAGE_KEY}:${list.id}`);

    return [...list.querySelectorAll<HTMLElement>(ITEM)].find(
        (item) => item.getAttribute('href') === previous,
    );
}

export function initMarkedList(list: HTMLElement): void {
    const active = list.querySelector<HTMLElement>(ACTIVE);
    if (active === null) {
        return;
    }

    const start = previousItem(list) ?? active;
    const marker = new ActiveMarker(list, markedPart(start), MARKER_CLASSES);
    if (start !== active) {
        requestAnimationFrame(() => {
            marker.moveTo(markedPart(active));
        });
    }

    sessionStorage.setItem(
        `${STORAGE_KEY}:${list.id}`,
        active.getAttribute('href') ?? '',
    );
    window.matchMedia(DESKTOP_QUERY).addEventListener('change', () => {
        marker.moveTo(markedPart(active));
    });
}
