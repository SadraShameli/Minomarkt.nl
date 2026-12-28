import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';

export const KeyOwner = {
    Everybody: 'everybody',
    Person: 'person',
} as const;

export type KeyOwner = (typeof KeyOwner)[keyof typeof KeyOwner];

export const queryKeys = {
    dishWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'dish-window', locale, address] as const,
    menuNow: (ids: readonly Id[]) =>
        [KeyOwner.Everybody, 'menu-now', [...new Set(ids)].toSorted()] as const,
    packageWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'package-window', locale, address] as const,
} as const;
