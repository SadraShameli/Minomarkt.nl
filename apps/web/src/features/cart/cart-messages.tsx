'use client';

import { useEffect, useEffectEvent } from 'react';

import {
    MessageSource,
    replaceMessages,
    showMessage,
    showMissingPart,
} from '~/components/messages';
import { useShopWords } from '~/components/problem-text/shop-words';
import { usePathname } from '~/lib/i18n/navigation';
import { onDemand } from '~/lib/on-demand';
import { folders, routes } from '~/lib/routes';
import { useLoadedAhead } from '~/lib/use-idle';

import { useCart } from './cart-provider';
import type { CartEvent } from './cart-wishes';
import type { MessageFacts } from './messages-of';
import { WishKind } from './wish-kind';

const texts = onDemand(() => import('./messages-of'));

type LoadedTexts = Awaited<ReturnType<typeof texts.load>>;

const CART_PAGES: ReadonlySet<string> = new Set([folders.cart, routes.cart]);

export function CartMessages({
    welcomeAmount,
}: Pick<MessageFacts, 'welcomeAmount'>) {
    const { cartClient } = useCart();
    const words = useShopWords();
    const isCartPage = CART_PAGES.has(usePathname());

    useLoadedAhead(texts.load);

    const show = useEffectEvent(
        (event: CartEvent, { messagesOf }: LoadedTexts) => {
            const { confirmations, standing } = messagesOf(event, {
                isCartPage,
                undo: (removedKey) => {
                    void cartClient.change({
                        kind: WishKind.Restore,
                        removedKey,
                    });
                },
                welcomeAmount,
                words,
            });
            replaceMessages(MessageSource.Cart, standing);
            for (const confirmation of confirmations) {
                showMessage(confirmation);
            }
        },
    );

    useEffect(
        () =>
            cartClient.listen((event) => {
                texts
                    .load()
                    .then((loaded) => show(event, loaded))
                    .catch((error: unknown) => {
                        reportError(error);
                        showMissingPart();
                    });
            }),
        [cartClient],
    );

    return null;
}
