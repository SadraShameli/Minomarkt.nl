import { useEffect, useState } from 'react';

const LATEST_MS = 3000;

export function useIdle(): boolean {
    const [isIdle, setIdle] = useState(false);

    useEffect(() => {
        const tell = () => setIdle(true);
        if (!('requestIdleCallback' in window)) {
            const timer = setTimeout(tell, LATEST_MS);
            return () => clearTimeout(timer);
        }
        const waiting = window.requestIdleCallback(tell, {
            timeout: LATEST_MS,
        });
        return () => window.cancelIdleCallback(waiting);
    }, []);

    return isIdle;
}
