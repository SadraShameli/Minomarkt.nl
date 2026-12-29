'use client';

import { useEffect, useEffectEvent } from 'react';

import {
    MessageSource,
    replaceMessages,
    showMessage,
} from '~/components/messages';
import { useShopWords } from '~/components/problem-text/shop-words';
import { usePathname } from '~/lib/i18n/navigation';
import { folders, routes } from '~/lib/routes';

import { useCart } from './cart-provider';
import type { CartEvent } from './cart-wishes';
import { type MessageFacts, messagesOf } from './messages-of';
import { WishKind } from './wish-kind';

const CART_PAGES: ReadonlySet<string> = new Set([folders.cart, routes.cart]);

export function CartMessages({
    welcomeAmount,
}: Pick<MessageFacts, 'welcomeAmount'>) {
    const { cartClient } = useCart();
    const words = useShopWords();
    const isCartPage = CART_PAGES.has(usePathname());

    const show = useEffectEvent((event: CartEvent) => {
        const { confirmations, standing } = messagesOf(event, {
            isCartPage,
            undo: (removedKey) => {
                void cartClient.change({ kind: WishKind.Restore, removedKey });
            },
            welcomeAmount,
            words,
        });
        replaceMessages(MessageSource.Cart, standing);
        for (const confirmation of confirmations) {
            showMessage(confirmation);
        }
    });

    useEffect(() => cartClient.listen((event) => show(event)), [cartClient]);

    return null;
}
