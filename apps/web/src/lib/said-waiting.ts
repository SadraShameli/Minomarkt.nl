'use client';

import {
    createContext,
    type Dispatch,
    type SetStateAction,
    useContext,
    useEffect,
} from 'react';

export const WaitingContext = createContext<Dispatch<SetStateAction<number>>>(
    () => undefined,
);

export function useSaidWaiting(isWaiting = true): void {
    const setWaiting = useContext(WaitingContext);

    useEffect(() => {
        if (!isWaiting) {
            return undefined;
        }
        setWaiting((count) => count + 1);
        return () => {
            setWaiting((count) => count - 1);
        };
    }, [isWaiting, setWaiting]);
}
