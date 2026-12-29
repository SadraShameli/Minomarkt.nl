'use client';

import type { CartDays } from '@minomarkt/shared/cart-days';
import { useEffect, useEffectEvent, useRef } from 'react';

import { useCart } from '~/features/cart/cart-provider';
import { WishKind } from '~/features/cart/wish-kind';
import { readCookie, writeCookie } from '~/features/consent/choice';
import { SIGNED_IN_MARKER } from '~/lib/signed-in-marker';

import { newVisit, VISIT_COOKIE } from './visit-cookie';

const SHOWN = 'prerenderingchange';

function isLoadedAhead(): boolean {
    return Reflect.get(document, 'prerendering') === true;
}

function isShown(): boolean {
    return !isLoadedAhead() && document.visibilityState === 'visible';
}

function keepVisit(days: CartDays): void {
    const { cookie } = document;
    if (readCookie(cookie, VISIT_COOKIE) === null) {
        const { secondsKept, value } = newVisit(
            days,
            readCookie(cookie, SIGNED_IN_MARKER) !== null,
        );
        writeCookie(VISIT_COOKIE, value, secondsKept);
    }
}

export function RememberOffer({ days }: { readonly days: CartDays }) {
    const { cartClient } = useCart();
    const isAsked = useRef(false);

    const remember = useEffectEvent(async (): Promise<void> => {
        if (isAsked.current || !isShown()) {
            return;
        }
        isAsked.current = true;
        keepVisit(days);
        await cartClient.settled();
        const { cart } = cartClient.read();
        if (cart && !cart.openOrder) {
            await cartClient.change({ kind: WishKind.RememberWelcome });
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
