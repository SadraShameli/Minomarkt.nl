import { focusInView } from '~/lib/focus-in-view';

let focused: Element | null = null;

export function focusQuietly(element: HTMLElement | null | undefined): void {
    if (element) {
        focused = element;
        focusInView(element);
        focused = null;
    }
}

export function isQuietFocus(element: Element): boolean {
    return element === focused;
}
