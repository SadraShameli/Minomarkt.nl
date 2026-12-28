import { type RefObject, useEffect, useEffectEvent } from 'react';

import { hasReducedMotion } from './reduced';

const MOUSE = 'mouse';
const SMALLEST_MOVE = 1;

interface Place {
    readonly x: number;
    readonly y: number;
}

let lastPlace: Place | null = null;
let isFollowing = false;

function followMouse(): void {
    if (isFollowing) {
        return;
    }
    isFollowing = true;
    document.addEventListener(
        'pointermove',
        ({ clientX, clientY, pointerType }) => {
            if (pointerType === MOUSE) {
                lastPlace = { x: clientX, y: clientY };
            }
        },
        { capture: true, passive: true },
    );
}

function hasMoved({ clientX, clientY }: PointerEvent): boolean {
    return (
        lastPlace !== null &&
        Math.hypot(clientX - lastPlace.x, clientY - lastPlace.y) >=
            SMALLEST_MOVE
    );
}

export function useMouseArrival(
    area: RefObject<Element | null>,
    arrive: () => void,
): void {
    const onArrival = useEffectEvent(arrive);

    useEffect(() => {
        const element = area.current;
        if (!element) {
            return;
        }

        const enter = (event: Event): void => {
            if (
                event instanceof PointerEvent &&
                event.pointerType === MOUSE &&
                hasMoved(event) &&
                !hasReducedMotion()
            ) {
                onArrival();
            }
        };
        followMouse();
        element.addEventListener('pointerenter', enter);

        return () => {
            element.removeEventListener('pointerenter', enter);
        };
    }, [area]);
}
