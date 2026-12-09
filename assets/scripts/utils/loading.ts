export const LOADING_CLASS = 'is-loading';

export async function withLoading<T>(
    element: HTMLElement,
    asyncFn: () => Promise<T>,
): Promise<T> {
    const wasDisabled = element.hasAttribute('disabled');
    element.classList.add(LOADING_CLASS);
    element.setAttribute('aria-busy', 'true');
    if (
        element instanceof HTMLButtonElement ||
        element instanceof HTMLInputElement
    ) {
        element.disabled = true;
    }

    try {
        return await asyncFn();
    } finally {
        element.classList.remove(LOADING_CLASS);
        element.removeAttribute('aria-busy');
        if (
            !wasDisabled &&
            (element instanceof HTMLButtonElement ||
                element instanceof HTMLInputElement)
        ) {
            element.disabled = false;
        }
    }
}
