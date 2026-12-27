import { useSyncExternalStore } from 'react';

export interface OnDemand<Part> {
    readonly follow: (tell: () => void) => () => void;
    readonly isAsked: () => boolean;
    readonly load: () => Promise<Part>;
    readonly read: () => Part | null;
}

export function onDemand<Part>(ask: () => Promise<Part>): OnDemand<Part> {
    const listeners = new Set<() => void>();
    let part: Part | null = null;
    let loading: Promise<Part> | null = null;

    async function take(): Promise<Part> {
        try {
            part = await ask();
        } catch (error) {
            loading = null;
            throw error;
        }
        listeners.forEach((tell) => {
            tell();
        });
        return part;
    }

    return {
        follow: (tell) => {
            listeners.add(tell);
            return () => {
                listeners.delete(tell);
            };
        },
        isAsked: () => loading !== null,
        load: () => {
            loading ??= take();
            return loading;
        },
        read: () => part,
    };
}

export function usePart<Part>({ follow, read }: OnDemand<Part>): Part | null {
    return useSyncExternalStore(follow, read, () => null);
}
