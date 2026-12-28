import { useCallback, useSyncExternalStore } from 'react';

const PHONE_QUERY = '(width < 801px)';

export function useMatches(query: string): boolean {
    const follow = useCallback(
        (change: () => void) => {
            const screen = window.matchMedia(query);
            screen.addEventListener('change', change);

            return () => {
                screen.removeEventListener('change', change);
            };
        },
        [query],
    );

    return useSyncExternalStore(
        follow,
        () => window.matchMedia(query).matches,
        () => false,
    );
}

export function useIsMobile(): boolean {
    return useMatches(PHONE_QUERY);
}
