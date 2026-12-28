'use client';

import { splitLocale } from '@minomarkt/shared/locale-path';
import { useTranslations } from 'next-intl';
import { type ComponentProps, useEffect, useEffectEvent, useRef } from 'react';

import { MessageSource, MessageType, showMessage } from '~/components/messages';
import { WaitingLimit } from '~/components/page/waiting';
import { Link, useRouter } from '~/lib/i18n/navigation';
import { askBeforeLeaving } from '~/lib/leaving';
import { useMove } from '~/lib/moving';
import { holdPress } from '~/lib/press-guard';
import { routes } from '~/lib/routes';

import type { CartClient } from './cart-client';
import { WishKind } from './wish-kind';

const WAITING_ADDRESSES: ReadonlySet<string> = new Set([
    routes.cart,
    routes.checkout.index,
]);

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
    cartClient: CartClient,
    work: Promise<boolean>,
    tooSlowText: string,
): Promise<boolean> {
    let clock: number | undefined;
    const tooSlow = new Promise<null>((resolve) => {
        clock = window.setTimeout(resolve, WaitingLimit.Action, null);
    });
    const isAccepted = await Promise.race([work, tooSlow]);
    window.clearTimeout(clock);
    if (isAccepted === null && cartClient.read().askedOrder !== null) {
        return work;
    }
    if (isAccepted === null) {
        showMessage({
            kind: MessageType.Error,
            source: MessageSource.Cart,
            text: tooSlowText,
        });
    }
    return isAccepted === true;
}

async function settle(cartClient: CartClient, opensOrder: boolean) {
    if (opensOrder) {
        void cartClient.change({ kind: WishKind.OpenOrder });
    }
    return cartClient.settled();
}

export function useWaitingLinks(cartClient: CartClient): void {
    const t = useTranslations('faults');
    const move = useMove();
    const router = useRouter();
    const isFollowing = useRef(false);

    const follow = useEffectEvent(
        async (link: HTMLAnchorElement, opensOrder: boolean): Promise<void> => {
            const release = holdPress();
            const { hash, search } = link;
            const { pathname } = splitLocale(link.pathname);
            isFollowing.current = true;
            link.ariaBusy = 'true';
            const mayLeave = await isInOrder(
                cartClient,
                settle(cartClient, opensOrder),
                t('tooSlow'),
            );
            isFollowing.current = false;
            link.ariaBusy = null;
            release();
            const isEmpty = cartClient.read().count === 0;
            if (mayLeave && !(pathname === routes.checkout.index && isEmpty)) {
                askBeforeLeaving(pathname, () => {
                    move(() => router.push(`${pathname}${search}${hash}`));
                });
            }
        },
    );

    const wait = useEffectEvent((event: MouseEvent): void => {
        const link = linkOf(event);
        const { pathname } = splitLocale(link?.pathname ?? '');
        if (
            link?.origin !== window.location.origin ||
            !WAITING_ADDRESSES.has(pathname) ||
            !isPlain(event, link)
        ) {
            return;
        }
        const { cart, isChanging } = cartClient.read();
        const opensOrder =
            pathname === routes.checkout.index &&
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
