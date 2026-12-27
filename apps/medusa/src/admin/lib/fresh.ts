import { useEffect, useState } from 'react';

const LOOK_MS = 5000;
const TURNS_MISSED = 3;

export const LIVE_MS = 10_000;

export const LIVE_QUERY = { networkMode: 'always', retry: false } as const;

export const ASKS_AGAIN = {
    refetchInterval: LIVE_MS,
    refetchOnWindowFocus: 'always',
} as const;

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
