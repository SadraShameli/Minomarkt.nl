import { useSyncExternalStore } from 'react';

import { neverChanges } from './never-changes';

export function useInBrowser(): boolean {
    return useSyncExternalStore(
        neverChanges,
        () => true,
        () => false,
    );
}
