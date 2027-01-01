import { useEffect, useLayoutEffect, useState } from 'react';

type Go = () => void;

interface Asked {
    readonly go: Go;
    readonly isAction: boolean;
}

interface TypedForm {
    readonly ask: (asked: Asked) => void;
    readonly isLeftFor: (address: string) => boolean;
}

const typedForms = new Set<TypedForm>();
let isLetGo = false;

export function letGo(): void {
    isLetGo = true;
}

function isOtherPage(address: string, hasOwnSearch: boolean): boolean {
    const { href, pathname, search } = window.location;
    const next = new URL(address, href);
    return (
        next.pathname !== pathname || (hasOwnSearch && next.search !== search)
    );
}

export function askBeforeLeaving(address: string, go: Go): void {
    const form = [...typedForms].findLast(({ isLeftFor }) =>
        isLeftFor(address),
    );
    if (form) {
        form.ask({ go, isAction: false });
    } else {
        go();
    }
}

export function askBeforeAction(go: Go): void {
    const form = [...typedForms].at(-1);
    if (form) {
        form.ask({ go, isAction: true });
    } else {
        go();
    }
}

function keepPage(event: BeforeUnloadEvent): void {
    if (!isLetGo && !document.documentElement.hidden) {
        event.preventDefault();
    }
}

async function traverse(key: string, done: () => void): Promise<void> {
    const { committed, finished } = window.navigation.traverseTo(key);
    await Promise.allSettled([committed, finished]);
    done();
}

function holdBack({ ask, isLeftFor }: TypedForm, done: () => void): () => void {
    if (!('navigation' in window)) {
        return () => undefined;
    }
    const { navigation } = window;
    const hold = (event: NavigateEvent): void => {
        const { cancelable, destination, navigationType } = event;
        if (
            !isLetGo &&
            !event.defaultPrevented &&
            cancelable &&
            navigationType === 'traverse' &&
            isLeftFor(destination.url)
        ) {
            const { key } = destination;
            event.preventDefault();
            ask({
                go: () => void traverse(key, done),
                isAction: false,
            });
        }
    };
    navigation.addEventListener('navigate', hold);
    return () => {
        navigation.removeEventListener('navigate', hold);
    };
}

export function useLeaving(isTyped: boolean, hasOwnSearch: boolean) {
    const [asked, setAsked] = useState<Asked | null>(null);
    const [isLeaving, setIsLeaving] = useState(false);
    const isHeld = isTyped && !isLeaving;
    const stay = (): void => setAsked(null);

    useLayoutEffect(() => {
        if (!isHeld) {
            return undefined;
        }
        const form: TypedForm = {
            ask: setAsked,
            isLeftFor: (address) => isOtherPage(address, hasOwnSearch),
        };
        isLetGo = false;
        typedForms.add(form);
        window.addEventListener('beforeunload', keepPage);
        const releaseBack = holdBack(form, () => setAsked(null));
        return () => {
            typedForms.delete(form);
            window.removeEventListener('beforeunload', keepPage);
            releaseBack();
        };
    }, [hasOwnSearch, isHeld]);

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
        letGo();
        if (asked.isAction) {
            setAsked(null);
        } else {
            setIsLeaving(true);
        }
        asked.go();
    }

    return { isAsked: asked !== null, isLeaving, leave, stay };
}
