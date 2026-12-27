'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    type ComponentProps,
    useEffect,
    useEffectEvent,
    useRef,
} from 'react';

import {
    MessageSource,
    MessageType,
    showMessage,
} from '~/components/messages';
import { WaitingLimit } from '~/components/page/waiting';
import { TOO_SLOW } from '~/components/problem-text/general';
import { holdPress } from '~/lib/press-guard';

import type { CartStore } from './cart-store';
import { WishKind } from './cart-wishes';

export const CART_ADDRESS = '/cart/';
export const CHECKOUT_ADDRESS = '/afrekenen/';

const WAITING_ADDRESSES: readonly string[] = [CART_ADDRESS, CHECKOUT_ADDRESS];

function linkOf({ target }: MouseEvent): HTMLAnchorElement | null {
    return target instanceof Element
        ? target.closest<HTMLAnchorElement>('a[href]')
        : null;
}

function isPlain(event: MouseEvent, { target }: HTMLAnchorElement): boolean {
    return (
        event.button === 0 &&
        !event.defaultPrevented &&
        !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
        (target === '' || target === '_self')
    );
}

async function isInOrder(
    store: CartStore,
    work: Promise<boolean>,
): Promise<boolean> {
    let clock: number | undefined;
    const tooSlow = new Promise<null>((resolve) => {
        clock = window.setTimeout(resolve, WaitingLimit.Action, null);
    });
    const isAccepted = await Promise.race([work, tooSlow]);
    window.clearTimeout(clock);
    if (isAccepted === null && store.read().askedOrder !== null) {
        return work;
    }
    if (isAccepted === null) {
        showMessage({
            kind: MessageType.Error,
            source: MessageSource.Cart,
            text: TOO_SLOW,
        });
    }
    return isAccepted === true;
}

async function settle(store: CartStore, opensOrder: boolean) {
    if (opensOrder) {
        void store.change({ kind: WishKind.OpenOrder });
    }
    return store.settled();
}

export function useWaitingLinks(store: CartStore): void {
    const router = useRouter();
    const isFollowing = useRef(false);

    const follow = useEffectEvent(
        async (
            link: HTMLAnchorElement,
            opensOrder: boolean,
        ): Promise<void> => {
            const release = holdPress();
            const { hash, pathname, search } = link;
            isFollowing.current = true;
            link.ariaBusy = 'true';
            const mayLeave = await isInOrder(
                store,
                settle(store, opensOrder),
            );
            isFollowing.current = false;
            link.ariaBusy = null;
            release();
            const isEmpty = store.read().count === 0;
            if (mayLeave && !(pathname === CHECKOUT_ADDRESS && isEmpty)) {
                router.push(`${pathname}${search}${hash}`);
            }
        },
    );

    const wait = useEffectEvent((event: MouseEvent): void => {
        const link = linkOf(event);
        if (
            link === null ||
            link.origin !== window.location.origin ||
            !WAITING_ADDRESSES.includes(link.pathname) ||
            !isPlain(event, link)
        ) {
            return;
        }
        const { cart, isChanging } = store.read();
        const opensOrder =
            link.pathname === CHECKOUT_ADDRESS &&
            cart !== null &&
            cart.openOrder !== null;
        if (isChanging || opensOrder) {
            event.preventDefault();
            if (!isFollowing.current) {
                void follow(link, opensOrder);
            }
        }
    });

    useEffect(() => {
        const listen = (event: MouseEvent): void => {
            wait(event);
        };
        window.addEventListener('click', listen, { capture: true });
        return () => {
            window.removeEventListener('click', listen, { capture: true });
        };
    }, []);
}

export function WaitingLink(
    props: Omit<ComponentProps<typeof Link>, 'prefetch'>,
) {
    return <Link {...props} prefetch={false} />;
}
