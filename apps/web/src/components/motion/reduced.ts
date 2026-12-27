import { useSyncExternalStore } from 'react';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function hasReducedMotion(): boolean {
    return window.matchMedia(REDUCED_QUERY).matches;
}

function followReducedMotion(change: () => void): () => void {
    const query = window.matchMedia(REDUCED_QUERY);
    query.addEventListener('change', change);

    return () => {
        query.removeEventListener('change', change);
    };
}

function standsStillOnServer(): boolean {
    return true;
}

export function useReducedMotion(): boolean {
    return useSyncExternalStore(
        followReducedMotion,
        hasReducedMotion,
        standsStillOnServer,
    );
}
