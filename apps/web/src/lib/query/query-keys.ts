import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import type { ListGroup } from '@minomarkt/shared/values/search';

export const KeyOwner = {
    Everybody: 'everybody',
    Person: 'person',
} as const;

export type KeyOwner = (typeof KeyOwner)[keyof typeof KeyOwner];

const PRESENT = [KeyOwner.Everybody, 'now'] as const;

export const queryKeys = {
    dishList: (locale: Locale) =>
        [KeyOwner.Everybody, 'dish-list', locale] as const,
    dishWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'dish-window', locale, address] as const,
    foundIds: (word: string, group: ListGroup, locale: Locale) =>
        [KeyOwner.Everybody, 'found-ids', locale, group, word] as const,
    itemsNow: (ids: readonly Id[]) =>
        [...PRESENT, 'items', [...new Set(ids)].toSorted()] as const,
    menuNow: [...PRESENT, 'menu'],
    packageWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'package-window', locale, address] as const,
    present: PRESENT,
    searchResults: (word: string, locale: Locale) =>
        [KeyOwner.Everybody, 'search-results', locale, word] as const,
    suggestions: (word: string, most: number, locale: Locale) =>
        [KeyOwner.Everybody, 'suggestions', locale, word, most] as const,
} as const;
