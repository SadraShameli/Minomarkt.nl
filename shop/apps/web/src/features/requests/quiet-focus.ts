let focused: Element | null = null;

export function focusQuietly(element: HTMLElement | null | undefined): void {
    focused = element ?? null;
    element?.focus();
    focused = null;
}

export function isQuietFocus(element: Element): boolean {
    return element === focused;
}
