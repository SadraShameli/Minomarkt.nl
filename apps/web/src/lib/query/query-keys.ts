import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';

export const KeyOwner = {
    Everybody: 'everybody',
    Person: 'person',
    Visitor: 'visitor',
} as const;

export type KeyOwner = (typeof KeyOwner)[keyof typeof KeyOwner];

const PRESENT = [KeyOwner.Everybody, 'now'] as const;

export const queryKeys = {
    cart: (locale: Locale) => [KeyOwner.Visitor, 'cart', locale] as const,
    cartChange: (locale: Locale) =>
        [KeyOwner.Visitor, 'cart-change', locale] as const,
    checkout: (locale: Locale) =>
        [KeyOwner.Visitor, 'checkout', locale] as const,
    dishWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'dish-window', locale, address] as const,
    itemsNow: (ids: readonly Id[]) =>
        [...PRESENT, 'items', [...new Set(ids)].toSorted()] as const,
    menuNow: [...PRESENT, 'menu'],
    packageWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'package-window', locale, address] as const,
    orderAgain: (number: string, locale: Locale) =>
        [KeyOwner.Visitor, 'order-again', locale, number] as const,
    present: PRESENT,
} as const;
