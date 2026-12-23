export function isBusy(element: Element): boolean {
    return element.getAttribute('aria-busy') === 'true';
}
