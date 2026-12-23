export function onWindowWhilePlaced(
    element: HTMLElement,
    types: readonly string[],
    run: () => void,
    onRemoved?: () => void,
): void {
    const listening = new AbortController();
    const listener = (): void => {
        if (element.isConnected) {
            run();
        } else {
            listening.abort();
            onRemoved?.();
        }
    };
    for (const type of types) {
        window.addEventListener(type, listener, {
            passive: true,
            signal: listening.signal,
        });
    }
}
