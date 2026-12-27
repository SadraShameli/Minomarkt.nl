'use client';

import { useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useState,
    useTransition,
} from 'react';

type Move = (go: () => void) => void;

const SAID_AFTER_MS = 700;

const MoveContext = createContext<Move>((go) => {
    go();
});

export const useMove = (): Move => useContext(MoveContext);

export function MovingProvider({ children }: { readonly children: ReactNode }) {
    const t = useTranslations('common');
    const [isMoving, startMoving] = useTransition();
    const [isLong, setIsLong] = useState(false);

    useEffect(() => {
        if (!isMoving) {
            return undefined;
        }
        const { dataset } = document.documentElement;
        dataset.pageLeaving = '';
        const timer = window.setTimeout(setIsLong, SAID_AFTER_MS, true);
        return () => {
            delete dataset.pageLeaving;
            window.clearTimeout(timer);
            setIsLong(false);
        };
    }, [isMoving]);

    return (
        <MoveContext value={startMoving}>
            {children}
            <p className="sr-only" role="status">
                {isLong && t('loading')}
            </p>
        </MoveContext>
    );
}
