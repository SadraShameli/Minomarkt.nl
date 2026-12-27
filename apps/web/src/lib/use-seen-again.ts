import { useEffect, useEffectEvent, useRef } from 'react';

export function useSeenAgain(look: () => Promise<void>): void {
    const isLooking = useRef(false);
    const lookOnce = useEffectEvent(async (): Promise<void> => {
        if (isLooking.current || document.visibilityState !== 'visible') {
            return;
        }
        isLooking.current = true;
        try {
            await look();
        } finally {
            isLooking.current = false;
        }
    });

    useEffect(() => {
        const ended = new AbortController();
        const { signal } = ended;
        const see = (): void => {
            void lookOnce();
        };
        const seeFromMemory = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                isLooking.current = false;
                see();
            }
        };
        document.addEventListener('visibilitychange', see, { signal });
        window.addEventListener('focus', see, { signal });
        window.addEventListener('pageshow', seeFromMemory, { signal });
        return () => {
            ended.abort();
        };
    }, []);
}
