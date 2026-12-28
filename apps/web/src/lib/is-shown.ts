const UNSEEN = new Set(['collapse', 'hidden']);

export function isShown(element: Element): boolean {
    return Reflect.has(element, 'checkVisibility')
        ? element.checkVisibility()
        : element.getClientRects().length > 0;
}

export function isVisible(element: Element): boolean {
    return (
        isShown(element) && !UNSEEN.has(getComputedStyle(element).visibility)
    );
}
