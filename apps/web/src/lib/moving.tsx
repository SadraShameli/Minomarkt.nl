'use client';

import { useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
    useTransition,
} from 'react';

import { untilPageStays } from './page-leaving';
import { WaitingContext } from './said-waiting';

type Move = (go: () => Promise<void> | void) => void;

const SAID_AFTER_MS = 700;

const MoveContext = createContext<Move>((go) => {
    void go();
});

export const useMove = (): Move => useContext(MoveContext);

export function MovingProvider({ children }: { readonly children: ReactNode }) {
    const t = useTranslations('common');
    const [isMoving, startMoving] = useTransition();
    const [waiting, setWaiting] = useState(0);
    const [isLong, setIsLong] = useState(false);
    const isWaiting = isMoving || waiting > 0;
    const move = useCallback<Move>(
        (go) => {
            startMoving(async () => {
                await go();
                await untilPageStays();
            });
        },
        [startMoving],
    );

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
        <MoveContext value={move}>
            <WaitingContext value={setWaiting}>{children}</WaitingContext>
            <p aria-live="polite" className="sr-only" role="status">
                {isLong && t(isMoving ? 'loading' : 'wait')}
            </p>
        </MoveContext>
    );
}
