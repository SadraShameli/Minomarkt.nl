'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

import { readCookie } from '~/features/consent/choice';
import { writeCookie } from '~/features/consent/write-cookie';

import { useCart } from '../cart-provider';
import { WishKind } from '../cart-wishes';
import { newVisit, VISIT_COOKIE } from './visit-cookie';

const SHOWN = 'prerenderingchange';

function isLoadedAhead(): boolean {
    return Reflect.get(document, 'prerendering') === true;
}

function isShown(): boolean {
    return !isLoadedAhead() && document.visibilityState === 'visible';
}

function keepVisit(daysKept: number): void {
    if (readCookie(document.cookie, VISIT_COOKIE) === null) {
        const { secondsKept, value } = newVisit(daysKept);
        writeCookie(VISIT_COOKIE, value, secondsKept);
    }
}

export function RememberOffer({ daysKept }: { readonly daysKept: number }) {
    const { store } = useCart();
    const isAsked = useRef(false);

    const remember = useEffectEvent(async (): Promise<void> => {
        if (isAsked.current || !isShown()) {
            return;
        }
        isAsked.current = true;
        keepVisit(daysKept);
        await store.settled();
        const { cart } = store.read();
        if (cart && !cart.openOrder) {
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
