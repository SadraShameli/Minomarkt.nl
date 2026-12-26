'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

import { useCart } from '../cart-provider';
import { WishKind } from '../cart-wishes';

const SHOWN = 'prerenderingchange';

function isLoadedAhead(): boolean {
    return Reflect.get(document, 'prerendering') === true;
}

function isShown(): boolean {
    return !isLoadedAhead() && document.visibilityState === 'visible';
}

export function RememberOffer() {
    const { store } = useCart();
    const isAsked = useRef(false);

    const remember = useEffectEvent(async (): Promise<void> => {
        if (isAsked.current || !isShown()) {
            return;
        }
        isAsked.current = true;
        await store.settled();
        const { cart } = store.read();
        if (!cart?.openOrder && !cart?.welcome.remembered) {
            await store.change({ kind: WishKind.RememberWelcome });
        }
    });

    useEffect(() => {
        const ended = new AbortController();
        const { signal } = ended;
        const look = (): void => {
            void remember();
        };
        document.addEventListener(SHOWN, look, { signal });
        document.addEventListener('visibilitychange', look, { signal });
        look();
        return () => {
            ended.abort();
        };
    }, []);

    return null;
}
