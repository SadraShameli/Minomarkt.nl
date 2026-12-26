'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { AnimatePresence, motion } from 'motion/react';
import {
    type RefObject,
    useEffect,
    useEffectEvent,
    useRef,
} from 'react';

import { useReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { holdPress } from '~/lib/press-guard';

import { useCart } from '../cart-provider';
import { type CartEvent, type CartWish, WishKind } from '../cart-wishes';
import {
    cartEntries,
    type CartEntry,
    neighbourOf,
    restoredEntry,
} from './cart-entries';
import { CART_TITLE_ID } from './cart-title';
import { DishLine } from './dish-line';
import { BIN_MARK } from './line-controls';
import { PackageLine } from './package-line';

const FOLDED = { height: 0, opacity: 0 };
const OPEN = { height: 'auto', opacity: 1 };

function focusBin(list: HTMLElement | null, id: Id | null): void {
    const bin =
        id === null
            ? null
            : list?.querySelector<HTMLElement>(
                  `[${BIN_MARK}="${CSS.escape(id)}"]`,
              );
    (bin ?? document.getElementById(CART_TITLE_ID))?.focus({
        preventScroll: true,
    });
}

function isFocusLeft(list: HTMLElement | null): boolean {
    const { activeElement, body } = document;
    return (
        activeElement === null ||
        activeElement === body ||
        list?.contains(activeElement) === true
    );
}

function useFocusAfterChange(list: RefObject<HTMLElement | null>): void {
    const { store } = useCart();

    const follow = useEffectEvent(
        ({ after, before, problem, wish }: CartEvent): void => {
            if (problem !== null) {
                return;
            }
            const focusSoon = (id: Id | null): void => {
                window.requestAnimationFrame(() => {
                    focusBin(list.current, id);
                });
            };
            switch (wish.kind) {
                case WishKind.RemoveLine:
                case WishKind.RemovePackage: {
                    const removedId =
                        wish.kind === WishKind.RemoveLine
                            ? wish.lineId
                            : wish.packageKey;
                    if (isFocusLeft(list.current)) {
                        focusSoon(neighbourOf(removedId, before, after));
                    }
                    return;
                }
                case WishKind.Restore:
                    focusSoon(restoredEntry(wish.removedKey, before, after));
                    return;
                default:
                    return;
            }
        },
    );

    useEffect(() => store.listen((event) => follow(event)), [store]);
}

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
    const list = useRef<HTMLUListElement>(null);
    const removing = useRef(new Set<Id>());
    useFocusAfterChange(list);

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
            ref={list}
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
