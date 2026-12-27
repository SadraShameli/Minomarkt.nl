'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';

import {
    MessageSource,
    replaceMessages,
    showMessage,
} from '~/components/messages';

import { useCart } from './cart-provider';
import { type CartEvent, WishKind } from './cart-wishes';
import { type MessageFacts, messagesOf } from './messages-of';

const CART_PAGE = /^\/cart\/?$/;

export function CartMessages({
    welcomeAmount,
}: Pick<MessageFacts, 'welcomeAmount'>) {
    const { store } = useCart();
    const isCartPage = CART_PAGE.test(usePathname());

    const show = useEffectEvent((event: CartEvent) => {
        const { confirmations, standing } = messagesOf(event, {
            isCartPage,
            undo: (removedKey) => {
                void store.change({ kind: WishKind.Restore, removedKey });
            },
            welcomeAmount,
        });
        replaceMessages(MessageSource.Cart, standing);
        for (const confirmation of confirmations) {
            showMessage(confirmation);
        }
    });

    useEffect(() => store.listen((event) => show(event)), [store]);

    return null;
}
