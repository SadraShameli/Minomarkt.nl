import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';

export const KeyOwner = {
    Everybody: 'everybody',
    Person: 'person',
} as const;

export type KeyOwner = (typeof KeyOwner)[keyof typeof KeyOwner];

const PRESENT = [KeyOwner.Everybody, 'now'] as const;

export const queryKeys = {
    dishWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'dish-window', locale, address] as const,
    itemsNow: (ids: readonly Id[]) =>
        [...PRESENT, 'items', [...new Set(ids)].toSorted()] as const,
    menuNow: [...PRESENT, 'menu'],
    packageWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'package-window', locale, address] as const,
    present: PRESENT,
} as const;
