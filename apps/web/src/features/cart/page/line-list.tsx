'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { AnimatePresence } from 'motion/react';
import { useRef } from 'react';

import { useCart } from '~/features/cart/cart-provider';
import type { CartWish } from '~/features/cart/cart-wishes';
import { WishKind } from '~/features/cart/wish-kind';
import { holdPress } from '~/lib/press-guard';

import { cartEntries, type CartEntry } from './cart-entries';
import { DishLine } from './dish-line';
import { FoldingItem } from './folding-item';
import { LINE_LIST_ID } from './line-focus';
import { PackageLine } from './package-line';

const EARLY_PHOTOS = 3;

function removalOf(entry: CartEntry): CartWish {
    return 'line' in entry
        ? { kind: WishKind.RemoveLine, lineId: entry.id }
        : { kind: WishKind.RemovePackage, packageKey: entry.id };
}

export function LineList({
    cart,
}: {
    readonly cart: Pick<CartView, 'lines' | 'openOrder' | 'packages'>;
}) {
    const { cartClient, shownKeys } = useCart();
    const removing = useRef(new Set<Id>());

    async function remove(entry: CartEntry): Promise<void> {
        if (removing.current.has(entry.id)) {
            return;
        }
        removing.current.add(entry.id);
        const release = holdPress();
        const dishIds = 'line' in entry ? [entry.line.dishId] : [];
        await cartClient.change(removalOf(entry), [entry.id, ...dishIds]);
        removing.current.delete(entry.id);
        release();
    }

    return (
        <ul
            className="overflow-clip rounded-[24px] bg-white desktop:rounded-[32px]"
            id={LINE_LIST_ID}
        >
            <AnimatePresence
                initial={false}
                key={cart.openOrder?.address ?? ''}
            >
                {cartEntries(cart).map((entry, place) => (
                    <FoldingItem
                        className="not-first:border-t-2 not-first:border-primary-100"
                        key={shownKeys.get(entry.id) ?? entry.id}
                    >
                        {'line' in entry ? (
                            <DishLine
                                isEarly={place < EARLY_PHOTOS}
                                isFirst={place === 0}
                                line={entry.line}
                                onRemove={() => void remove(entry)}
                            />
                        ) : (
                            <PackageLine
                                onRemove={() => void remove(entry)}
                                ordered={entry.ordered}
                            />
                        )}
                    </FoldingItem>
                ))}
            </AnimatePresence>
        </ul>
    );
}
