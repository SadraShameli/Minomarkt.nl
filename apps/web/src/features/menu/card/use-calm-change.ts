'use client';

import {
    type RefObject,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';

const LEAVE_MS = 160;

export const CALM_FADE =
    'transition-opacity duration-340 ease-out in-data-leaving:opacity-0 in-data-leaving:duration-160 in-data-leaving:ease-in';

interface CalmChange<Value> {
    readonly isLeaving: boolean;
    readonly shown: Value;
    readonly skipFade: () => void;
}

export function useCalmChange<Value>(
    wanted: Value,
    areaRef: RefObject<HTMLElement | null>,
    isSame: (one: Value, other: Value) => boolean,
): CalmChange<Value> {
    const [shown, setShown] = useState(wanted);
    const [isSkipping, setSkipping] = useState(false);
    const place = useRef<number | null>(null);
    const isChanged = !isSame(shown, wanted);

    if (isChanged && isSkipping) {
        setSkipping(false);
        setShown(wanted);
    }

    useEffect(() => {
        if (!isChanged) {
            return undefined;
        }
        const timer = window.setTimeout(
            () => {
                place.current = window.scrollY;
                setShown(wanted);
            },
            hasReducedMotion() ? 0 : LEAVE_MS,
        );
        return () => window.clearTimeout(timer);
    }, [isChanged, wanted]);

    useLayoutEffect(() => {
        const top = place.current;
        const element = areaRef.current;
        if (element === null) {
            return;
        }
        element.style.minHeight = '';
        if (top === null) {
            return;
        }
        place.current = null;
        const missing =
            top + window.innerHeight - document.documentElement.scrollHeight;
        if (missing > 0) {
            element.style.minHeight = `${element.offsetHeight + missing}px`;
        }
        if (window.scrollY !== top) {
            window.scrollTo({ behavior: 'instant', top });
        }
    }, [areaRef, shown]);

    return {
        isLeaving: isChanged,
        shown,
        skipFade: () => setSkipping(true),
    };
}
