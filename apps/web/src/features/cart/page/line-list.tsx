'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { AnimatePresence, motion } from 'motion/react';
import { useRef } from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { useCart } from '~/features/cart/cart-provider';
import { type CartWish, WishKind } from '~/features/cart/cart-wishes';
import { holdPress } from '~/lib/press-guard';

import { cartEntries, type CartEntry } from './cart-entries';
import { DishLine } from './dish-line';
import { LINE_LIST_ID } from './line-focus';
import { PackageLine } from './package-line';

const FOLDED = { height: 0, opacity: 0 };
const OPEN = { height: 'auto', opacity: 1 };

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
    const { store } = useCart();
    const isStill = useReducedMotion();
    const removing = useRef(new Set<Id>());

    async function remove(entry: CartEntry): Promise<void> {
        if (removing.current.has(entry.id)) {
            return;
        }
        removing.current.add(entry.id);
        const release = holdPress();
        const dishIds = 'line' in entry ? [entry.line.dishId] : [];
        await store.change(removalOf(entry), [entry.id, ...dishIds]);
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
                    <motion.li
                        animate={OPEN}
                        className="overflow-clip not-first:border-t-2 not-first:border-primary-100"
                        exit={FOLDED}
                        initial={FOLDED}
                        key={entry.id}
                        transition={{
                            duration: isStill ? 0 : 0.42,
                            ease: Easing.Soft,
                        }}
                    >
                        {'line' in entry ? (
                            <DishLine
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
                    </motion.li>
                ))}
            </AnimatePresence>
        </ul>
    );
}
