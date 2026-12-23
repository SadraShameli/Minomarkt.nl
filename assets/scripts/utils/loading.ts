export const LOADING_CLASS = 'is-loading';

export function markBusy(element: HTMLElement): () => void {
    element.classList.add(LOADING_CLASS);
    element.setAttribute('aria-busy', 'true');

    return () => {
        element.classList.remove(LOADING_CLASS);
        element.removeAttribute('aria-busy');
    };
}

export async function withLoading<T>(
    element: HTMLElement,
    asyncFn: () => Promise<T>,
): Promise<T> {
    const release = markBusy(element);

    try {
        return await asyncFn();
    } finally {
        release();
    }
}
