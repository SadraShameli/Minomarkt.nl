import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

const LOOK_MS = 5000;
const TURNS_MISSED = 3;

export const LIVE_MS = 10_000;

export const LIVE_QUERY = { networkMode: 'always', retry: false } as const;

export const ASKS_AGAIN = {
    refetchInterval: LIVE_MS,
    refetchOnWindowFocus: 'always',
} as const;

type NeverRead = Pick<UseQueryResult, 'dataUpdatedAt' | 'errorUpdateCount'>;

export function wasNeverRead({
    dataUpdatedAt,
    errorUpdateCount,
}: NeverRead): boolean {
    return dataUpdatedAt === 0 && errorUpdateCount > 0;
}

export function hasFailed(
    query: NeverRead & Pick<UseQueryResult, 'isError'>,
): boolean {
    return query.isError || wasNeverRead(query);
}

export function useAskAgain(refetch: () => unknown) {
    const [isAsking, setIsAsking] = useState(false);

    async function askAgain(): Promise<void> {
        setIsAsking(true);
        try {
            await refetch();
        } finally {
            setIsAsking(false);
        }
    }

    return { askAgain, isAsking };
}

export function useIsOld(updatedAt: number, everyMs: number | null): boolean {
    const [oldAt, setOldAt] = useState<number | null>(null);

    useEffect(() => {
        if (everyMs === null || updatedAt === 0) {
            return;
        }
        let wasOld = false;
        const timer = setInterval(() => {
            if (document.visibilityState !== 'visible') {
                return;
            }
            const isOld = Date.now() - updatedAt > everyMs * TURNS_MISSED;
            if (isOld && wasOld) {
                setOldAt(updatedAt);
            }
            wasOld = isOld;
        }, LOOK_MS);
        return () => clearInterval(timer);
    }, [everyMs, updatedAt]);

    return oldAt === updatedAt;
}
