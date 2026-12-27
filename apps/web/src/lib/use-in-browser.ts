import { useSyncExternalStore } from 'react';

const neverChanges = () => () => undefined;

export function useInBrowser(): boolean {
    return useSyncExternalStore(
        neverChanges,
        () => true,
        () => false,
    );
}
