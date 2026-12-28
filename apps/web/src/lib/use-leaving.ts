import { useEffect, useState } from 'react';

import { useFreshPage } from './use-fresh-page';

const LONGEST_MS = 10_000;

let isLeaving = false;
let timer: number | undefined;

function stay(): void {
    window.clearTimeout(timer);
    isLeaving = false;
}

export function noteLeaving(): void {
    window.clearTimeout(timer);
    isLeaving = true;
    timer = window.setTimeout(stay, LONGEST_MS);
}

export function watchLeaving(): void {
    window.addEventListener('beforeunload', noteLeaving);
    window.addEventListener('pageshow', stay);
}

export function useLeaving(): boolean {
    const [isStillLeaving, setIsStillLeaving] = useState(() => isLeaving);
    useFreshPage();

    useEffect(() => {
        if (!isStillLeaving) {
            return undefined;
        }
        const wait = window.setTimeout(setIsStillLeaving, LONGEST_MS, false);
        return () => {
            window.clearTimeout(wait);
        };
    }, [isStillLeaving]);

    return isStillLeaving;
}
