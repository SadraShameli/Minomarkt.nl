import { useEffect, useState } from 'react';

type Go = () => void;
type Ask = (go: Go) => void;

const typedForms = new Set<Ask>();
let isLetGo = false;

export function letGo(): void {
    isLetGo = true;
}

function isOtherPage(address: string): boolean {
    const { href, pathname } = window.location;
    return new URL(address, href).pathname !== pathname;
}

export function askBeforeLeaving(address: string, go: Go): void {
    const ask = [...typedForms].at(-1);
    if (ask && isOtherPage(address)) {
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

async function traverse(key: string, done: () => void): Promise<void> {
    const { committed, finished } = window.navigation.traverseTo(key);
    await Promise.allSettled([committed, finished]);
    done();
}

function holdBack(ask: Ask, done: () => void): () => void {
    if (!('navigation' in window)) {
        return () => undefined;
    }
    const { navigation } = window;
    const hold = (event: NavigateEvent): void => {
        const { cancelable, destination, navigationType } = event;
        if (
            !isLetGo &&
            cancelable &&
            navigationType === 'traverse' &&
            isOtherPage(destination.url)
        ) {
            const { key } = destination;
            event.preventDefault();
            ask(() => {
                void traverse(key, done);
            });
        }
    };
    navigation.addEventListener('navigate', hold);
    return () => {
        navigation.removeEventListener('navigate', hold);
    };
}

export function useLeaving(isTyped: boolean) {
    const [asked, setAsked] = useState<{ readonly go: Go } | null>(null);
    const [isLeaving, setIsLeaving] = useState(false);
    const isHeld = isTyped && !isLeaving;
    const stay = (): void => setAsked(null);

    useEffect(() => {
        if (!isHeld) {
            return undefined;
        }
        const ask: Ask = (go) => setAsked({ go });
        isLetGo = false;
        typedForms.add(ask);
        window.addEventListener('beforeunload', keepPage);
        const releaseBack = holdBack(ask, () => setAsked(null));
        return () => {
            typedForms.delete(ask);
            window.removeEventListener('beforeunload', keepPage);
            releaseBack();
        };
    }, [isHeld]);

    useEffect(() => {
        const startAgain = ({ persisted }: PageTransitionEvent): void => {
            if (persisted) {
                setAsked(null);
                setIsLeaving(false);
            }
        };
        window.addEventListener('pageshow', startAgain);
        return () => {
            window.removeEventListener('pageshow', startAgain);
        };
    }, []);

    function leave(): void {
        if (asked === null || isLeaving) {
            return;
        }
        setIsLeaving(true);
        letGo();
        asked.go();
    }

    return { isAsked: asked !== null, isLeaving, leave, stay };
}
