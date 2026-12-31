import { useEffect, useEffectEvent } from 'react';

function reload(): void {
    window.location.reload();
}

export function useFreshPage(onRestore: () => void = reload): void {
    const restore = useEffectEvent(onRestore);
    useEffect(() => {
        function readAgain({ persisted }: PageTransitionEvent): void {
            if (persisted) {
                restore();
            }
        }
        window.addEventListener('pageshow', readAgain);
        return () => {
            window.removeEventListener('pageshow', readAgain);
        };
    }, []);
}
