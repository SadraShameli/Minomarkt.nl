import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import type { ListGroup } from '@minomarkt/shared/values/search';

export const KeyOwner = {
    Everybody: 'everybody',
    Order: 'order',
    Person: 'person',
    Visitor: 'visitor',
} as const;

export type KeyOwner = (typeof KeyOwner)[keyof typeof KeyOwner];

const PRESENT = [KeyOwner.Everybody, 'now'] as const;

const ofPerson = (id: Id) => [KeyOwner.Person, id] as const;

export const queryKeys = {
    allPoints: (id: Id) => [...ofPerson(id), 'points'] as const,
    account: (id: Id) => [...ofPerson(id), 'account'] as const,
    accountOverview: (id: Id, locale: Locale) =>
        [...ofPerson(id), 'overview', locale] as const,
    accountOverviews: (id: Id) => [...ofPerson(id), 'overview'] as const,
    addresses: (id: Id) => [...ofPerson(id), 'addresses'] as const,
    allergens: (id: Id, locale: Locale) =>
        [...ofPerson(id), 'allergens', locale] as const,
    cart: (locale: Locale) => [KeyOwner.Visitor, 'cart', locale] as const,
    cartChange: (locale: Locale) =>
        [KeyOwner.Visitor, 'cart-change', locale] as const,
    checkout: (locale: Locale) =>
        [KeyOwner.Visitor, 'checkout', locale] as const,
    dishList: (locale: Locale) =>
        [KeyOwner.Everybody, 'dish-list', locale] as const,
    dishWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'dish-window', locale, address] as const,
    foundIds: (word: string, group: ListGroup, locale: Locale) =>
        [KeyOwner.Everybody, 'found-ids', locale, group, word] as const,
    itemsNow: (ids: readonly Id[]) =>
        [...PRESENT, 'items', [...new Set(ids)].toSorted()] as const,
    mayOrder: (page: string) =>
        [KeyOwner.Visitor, 'may-order', page] as const,
    menuNow: [...PRESENT, 'menu'],
    order: (id: Id, number: string, locale: Locale) =>
        [...ofPerson(id), 'orders', 'one', locale, number] as const,
    orderAgain: (id: Id | null, number: string, locale: Locale) =>
        id === null
            ? ([KeyOwner.Order, number, locale, 'again'] as const)
            : ([
                  ...ofPerson(id),
                  'orders',
                  'one',
                  locale,
                  number,
                  'again',
              ] as const),
    orderList: (id: Id, locale: Locale, address: string) =>
        [...ofPerson(id), 'orders', 'list', locale, address] as const,
    orderWithKey: (number: string, locale: Locale) =>
        [KeyOwner.Order, number, locale] as const,
    orders: (id: Id) => [...ofPerson(id), 'orders'] as const,
    packageWindow: (address: string, locale: Locale) =>
        [KeyOwner.Everybody, 'package-window', locale, address] as const,
    person: ofPerson,
    points: (id: Id, locale: Locale, address: string) =>
        [...ofPerson(id), 'points', locale, address] as const,
    present: PRESENT,
    savedDishes: (id: Id) => [...ofPerson(id), 'saved-dishes'] as const,
    savedList: (id: Id, locale: Locale, address: string) =>
        [...ofPerson(id), 'saved-list', locale, address] as const,
    savedLists: (id: Id) => [...ofPerson(id), 'saved-list'] as const,
    searchResults: (word: string, locale: Locale) =>
        [KeyOwner.Everybody, 'search-results', locale, word] as const,
    suggestions: (word: string, most: number, locale: Locale) =>
        [KeyOwner.Everybody, 'suggestions', locale, word, most] as const,
    visitor: [KeyOwner.Visitor, 'who'],
} as const;
