'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useEffect, useEffectEvent } from 'react';

import { useCart } from '~/features/cart/cart-provider';
import type { CartEvent } from '~/features/cart/cart-wishes';
import { WishKind } from '~/features/cart/wish-kind';

import { neighbourOf, restoredEntry } from './cart-entries';
import { BIN_MARK } from './line-controls';

export const CART_TITLE_ID = 'cart-title';

export const LINE_LIST_ID = 'cart-lines';

function focusBin(id: Id | null): void {
    const bin =
        id === null
            ? null
            : document.querySelector<HTMLElement>(
                  `[${CSS.escape(BIN_MARK)}="${CSS.escape(id)}"]`,
              );
    (bin ?? document.getElementById(CART_TITLE_ID))?.focus({
        preventScroll: true,
    });
}

function focusSoon(id: Id | null): void {
    window.requestAnimationFrame(() => {
        focusBin(id);
    });
}

function isFocusLeft(): boolean {
    const { activeElement, body } = document;
    return (
        activeElement === null ||
        activeElement === body ||
        activeElement.closest(`#${LINE_LIST_ID}`) !== null
    );
}

export function useLineFocus(): void {
    const { cartClient } = useCart();

    const follow = useEffectEvent(
        ({ after, before, problem, wish }: CartEvent): void => {
            if (problem !== null) {
                return;
            }
            switch (wish.kind) {
                case WishKind.RemoveLine:
                case WishKind.RemovePackage: {
                    const removedId =
                        wish.kind === WishKind.RemoveLine
                            ? wish.lineId
                            : wish.packageKey;
                    if (isFocusLeft()) {
                        focusSoon(neighbourOf(removedId, before, after));
                    }
                    return;
                }
                case WishKind.Restore: {
                    focusSoon(restoredEntry(wish.removedKey, before, after));
                    return;
                }
                default: {
                    return;
                }
            }
        },
    );

    useEffect(() => cartClient.listen((event) => follow(event)), [cartClient]);
}
