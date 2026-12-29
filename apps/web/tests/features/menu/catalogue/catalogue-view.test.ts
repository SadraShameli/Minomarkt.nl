import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { cardOfDish } from '~/features/menu/catalogue/card-of-dish';
import {
    type CatalogueBase,
    catalogueView,
    type CatalogueWords,
} from '~/features/menu/catalogue/catalogue-view';
import { DishList } from '~/features/menu/catalogue/dish-list';
import { listedDishes } from '~/features/menu/catalogue/filter-dishes';
import {
    EVERYTHING,
    PlaceKind,
    type Selection,
} from '~/features/menu/catalogue/selection';

import { BOOK, MENU } from './examples';

const WORDS: CatalogueWords = {
    common: translatorIn('nl', 'common'),
    counts: translatorIn('nl', 'common.count'),
    labels: translatorIn('nl', 'common.dish.labels'),
    locale: 'nl',
    menu: translatorIn('nl', 'menu'),
    t: translatorIn('nl', 'menu.catalogue'),
};
const BASE: CatalogueBase = {
    book: BOOK,
    categories: MENU.categories,
    depositMode: 'off',
    firstCategoryIds: ['drinken'],
    groups: [],
};
const { dishes: DISHES } = DishList.parse({ dishes: listedDishes(MENU) });

function view(change: Partial<Selection>, foundIds: string[] | null = null) {
    return catalogueView(
        BASE,
        { dishes: DISHES, toCard: cardOfDish },
        foundIds,
        { page: 1, selection: { ...EVERYTHING, ...change } },
        WORDS,
    );
}

function idsOf({ dishes }: ReturnType<typeof view>): string[] {
    return dishes.map(({ dish }) => dish.id);
}

describe('what the browser shows for an address', () => {
    it('starts with the categories that the page puts first', () => {
        expect(idsOf(view({})).slice(0, 2)).toEqual(['ayran', 'cola']);
    });

    it('filters on what only the light list knows', () => {
        expect(idsOf(view({ ingredients: ['kip'] }))).toContain('pizza-kip');
        expect(
            idsOf(
                view({ place: { address: 'pittig', kind: PlaceKind.Tag } }),
            ).toSorted(),
        ).toEqual(['pizza-kip', 'wrap-kip']);
    });

    it('keeps the order of the search', () => {
        const found = view({ word: 'drinken' }, ['cola', 'weg', 'ayran']);
        expect(idsOf(found)).toEqual(['cola', 'ayran']);
        expect(found.count).toBe('2 gerechten');
    });

    it('gives a card only the allergens of a dish', () => {
        const [pizza] = view({ word: 'pizza' }, ['margherita']).dishes;
        expect(pizza?.dish.terms.map(({ kind }) => kind)).toEqual(
            pizza?.dish.terms.map(() => 'allergen'),
        );
        expect(pizza?.dish).not.toHaveProperty('categoryIds');
    });
});
