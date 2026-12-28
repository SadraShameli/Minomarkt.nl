const SEARCH_ICONS = 'input[type="search"] + [role="img"]';

export function hideSearchIcon(place: HTMLElement | null): void {
    for (const icon of place?.querySelectorAll(SEARCH_ICONS) ?? []) {
        icon.setAttribute('aria-hidden', 'true');
    }
}
