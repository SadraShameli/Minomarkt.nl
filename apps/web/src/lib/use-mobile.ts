import { useSyncExternalStore } from 'react';

const PHONE_QUERY = '(width < 801px)';

function followWidth(change: () => void): () => void {
    const query = window.matchMedia(PHONE_QUERY);
    query.addEventListener('change', change);

    return () => {
        query.removeEventListener('change', change);
    };
}

export function useIsMobile(): boolean {
    return useSyncExternalStore(
        followWidth,
        () => window.matchMedia(PHONE_QUERY).matches,
        () => false,
    );
}
