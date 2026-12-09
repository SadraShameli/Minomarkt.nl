import { flushSync } from 'react-dom';

function rethrowUnlessSkipped(error: unknown): void {
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
        throw error;
    }
}

export function crossfade(update: () => void): void {
    if (
        !document.startViewTransition ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        update();
        return;
    }
    const transition = document.startViewTransition(() => flushSync(update));
    transition.ready.catch(rethrowUnlessSkipped);
    transition.finished.catch(rethrowUnlessSkipped);
}
