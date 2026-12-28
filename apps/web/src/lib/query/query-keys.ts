import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';

export const KeyOwner = {
    Everybody: 'everybody',
    Person: 'person',
} as const;

export type KeyOwner = (typeof KeyOwner)[keyof typeof KeyOwner];

const MENU_NOW = [KeyOwner.Everybody, 'menu-now'] as const;

export const queryKeys = {
    everyMenuNow: MENU_NOW,
    dishWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'dish-window', locale, address] as const,
    menuNow: (ids: readonly Id[]) =>
        [...MENU_NOW, [...new Set(ids)].toSorted()] as const,
    packageWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'package-window', locale, address] as const,
} as const;
