const CLEANING = 'scroll';

export function onWindowWhilePlaced(
    element: HTMLElement,
    types: readonly string[],
    run: () => void,
    onRemoved?: () => void,
): void {
    const listening = new AbortController();
    for (const type of new Set([...types, CLEANING])) {
        const isWanted = types.includes(type);
        window.addEventListener(
            type,
            () => {
                if (!element.isConnected) {
                    listening.abort();
                    onRemoved?.();
                } else if (isWanted) {
                    run();
                }
            },
            { passive: true, signal: listening.signal },
        );
    }
}
