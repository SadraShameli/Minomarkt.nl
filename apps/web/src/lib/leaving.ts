import { useEffect, useState } from 'react';

import { useBackCloses } from '~/lib/use-back-closes';

type Go = () => void;

interface AskedToLeave {
    readonly go: Go;
    readonly isBack: boolean;
}

const STILL_HERE_MS = 500;

const typedForms = new Set<(go: Go) => void>();
let isLetGo = false;

export function letGo(): void {
    isLetGo = true;
}

export function askBeforeLeaving(address: string, go: Go): void {
    const { href, pathname } = window.location;
    const ask = [...typedForms].at(-1);
    if (ask && new URL(address, href).pathname !== pathname) {
        ask(go);
    } else {
        go();
    }
}

function keepPage(event: BeforeUnloadEvent): void {
    if (!isLetGo) {
        event.preventDefault();
    }
}

function goBackPastQuestion(): void {
    window.history.go(-2);
}

export function useLeaving(isTyped: boolean) {
    const [asked, setAsked] = useState<AskedToLeave | null>(null);
    const [isLeaving, setIsLeaving] = useState(false);
    const isHeld = isTyped && !isLeaving;

    useBackCloses(isHeld && asked === null, () => {
        setAsked({ go: goBackPastQuestion, isBack: true });
    });

    useEffect(() => {
        if (!isHeld) {
            return undefined;
        }
        const ask = (go: Go): void => setAsked({ go, isBack: false });
        isLetGo = false;
        typedForms.add(ask);
        window.addEventListener('beforeunload', keepPage);
        return () => {
            typedForms.delete(ask);
            window.removeEventListener('beforeunload', keepPage);
        };
    }, [isHeld]);

    useEffect(() => {
        const startAgain = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                isLetGo = false;
                setAsked(null);
                setIsLeaving(false);
            }
        };
        window.addEventListener('pageshow', startAgain);
        return () => {
            window.removeEventListener('pageshow', startAgain);
        };
    }, []);

    return {
        isAsked: asked !== null,
        isLeaving,
        leave: (): void => {
            if (asked === null || isLeaving) {
                return;
            }
            setIsLeaving(true);
            letGo();
            asked.go();
            if (asked.isBack) {
                window.setTimeout(setAsked, STILL_HERE_MS, null);
            }
        },
        stay: (): void => setAsked(null),
    };
}
