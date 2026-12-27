import { useEffect } from 'react';

function readAgain({ persisted }: PageTransitionEvent): void {
    if (persisted) {
        window.location.reload();
    }
}

export function useFreshPage(): void {
    useEffect(() => {
        window.addEventListener('pageshow', readAgain);
        return () => {
            window.removeEventListener('pageshow', readAgain);
        };
    }, []);
}
