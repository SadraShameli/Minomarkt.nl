'use client';

import { useTranslations } from 'next-intl';
import {
    createContext,
    type Dispatch,
    type ReactNode,
    type SetStateAction,
    useContext,
    useEffect,
    useState,
    useTransition,
} from 'react';

type Move = (go: () => Promise<void> | void) => void;

const SAID_AFTER_MS = 700;

const MoveContext = createContext<Move>((go) => {
    void go();
});

const WaitingContext = createContext<Dispatch<SetStateAction<number>>>(
    () => undefined,
);

export const useMove = (): Move => useContext(MoveContext);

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

export function SaidWaiting(): null {
    useSaidWaiting();
    return null;
}

export function MovingProvider({ children }: { readonly children: ReactNode }) {
    const t = useTranslations('common');
    const [isMoving, startMoving] = useTransition();
    const [waiting, setWaiting] = useState(0);
    const [isLong, setIsLong] = useState(false);
    const isWaiting = isMoving || waiting > 0;

    useEffect(() => {
        if (!isMoving) {
            return undefined;
        }
        const { dataset } = document.documentElement;
        dataset.pageLeaving = '';
        return () => {
            delete dataset.pageLeaving;
        };
    }, [isMoving]);

    useEffect(() => {
        const showAgain = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                delete document.documentElement.dataset.pageLeaving;
            }
        };
        window.addEventListener('pageshow', showAgain);
        return () => {
            window.removeEventListener('pageshow', showAgain);
        };
    }, []);

    useEffect(() => {
        if (!isWaiting) {
            return undefined;
        }
        const timer = window.setTimeout(setIsLong, SAID_AFTER_MS, true);
        return () => {
            window.clearTimeout(timer);
            setIsLong(false);
        };
    }, [isWaiting]);

    return (
        <MoveContext value={startMoving}>
            <WaitingContext value={setWaiting}>{children}</WaitingContext>
            <p aria-live="polite" className="sr-only" role="status">
                {isLong && t(isMoving ? 'loading' : 'wait')}
            </p>
        </MoveContext>
    );
}
