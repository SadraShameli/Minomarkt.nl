import type { SearchParams } from 'nuqs/server';
import { describe, expect, it } from 'vitest';

import {
    catalogueBreadcrumb,
    pathOfList,
} from '~/features/menu/catalogue/catalogue-trail';
import {
    type CataloguePlace,
    PlaceKind,
    selectionOf,
} from '~/features/menu/catalogue/selection';

import { BOOK, MENU } from './examples';

const NESTED = {
    ...MENU,
    categories: MENU.categories.map((category) =>
        category.address === 'kip-pizza-s'
            ? { ...category, parentId: 'pizza' }
            : category,
    ),
};

function namesOf(
    place: CataloguePlace | null,
    title?: string,
    asked: SearchParams = {},
) {
    const { crumbs } = catalogueBreadcrumb(
        {
            book: BOOK,
            groups: [],
            homeName: 'Home',
            menu: NESTED,
            orderPageName: 'Eten bestellen',
            selection: selectionOf(asked, place, BOOK),
        },
        title,
    );
    return crumbs.map(({ address, name }) => [name, address]);
}

describe('the breadcrumb of a list of dishes', () => {
    it('has the categories above a category', () => {
        expect(
            namesOf(
                { address: 'kip-pizza-s', kind: PlaceKind.Category },
                "Kip pizza's",
            ),
        ).toEqual([
            ['Home', '/'],
            ['Eten bestellen', '/producten/'],
            ["Pizza's", '/product-category/pizza/'],
            ["Kip pizza's", '/product-category/kip-pizza-s/'],
        ]);
    });

    it('keeps filters out of the addresses', () => {
        expect(namesOf(null, undefined, { _paged: '2' })).toEqual([
            ['Home', '/'],
            ['Eten bestellen', '/producten/'],
        ]);
    });

    it('stands under the order page for an ingredient', () => {
        const place = { address: 'kip', kind: PlaceKind.Ingredient };
        expect(namesOf(place, 'Gerechten met kip')).toEqual([
            ['Home', '/'],
            ['Eten bestellen', '/producten/'],
            ['Gerechten met kip', pathOfList(place, BOOK)],
        ]);
    });
});
