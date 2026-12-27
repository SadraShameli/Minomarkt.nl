import { DishLabel } from '@minomarkt/shared/values/catalogue';
import type { SearchParams } from 'nuqs/server';
import { describe, expect, it } from 'vitest';

import {
    addressOfSelection,
    EVERYTHING,
    inCategories,
    placeOfPath,
    rightAddress,
    type Selection,
    selectionAt,
    selectionOf,
} from '~/features/menu/catalogue/selection';

import { BOOK } from './examples';

const IN_POLISH = {
    ...BOOK,
    places: {
        ...BOOK.places,
        category: BOOK.places.category.map((place) =>
            place.address === 'drinken'
                ? { ...place, localAddress: 'napoje' }
                : place,
        ),
    },
};

function read(path: string, parameters: SearchParams = {}): Selection {
    return selectionOf(parameters, placeOfPath(path, BOOK), BOOK);
}

function correct(
    path: string,
    parameters: SearchParams,
    pages = 9,
): string | null {
    const right = rightAddress(
        { parameters, path },
        read(path, parameters),
        BOOK,
        pages,
    );
    return right === null ? null : decodeURIComponent(right);
}

describe('reading an address', () => {
    it.each<[string, SearchParams, Partial<Selection>]>([
        ['/producten/', {}, {}],
        [
            '/producten/',
            { _product_category: 'drinken,nagerechten' },
            { categories: ['drinken', 'nagerechten'] },
        ],
        [
            '/producten/',
            { '_product_category[]': ['drinken', 'nagerechten'] },
            { categories: ['drinken', 'nagerechten'] },
        ],
        [
            '/producten/',
            { _product_category: 'dranken' },
            { categories: ['drinken'] },
        ],
        [
            '/producten/',
            {
                _product_allergens: 'gluten,onbekend',
                _product_ingredients: 'kip,kip,ei',
                _product_labels: 'pittig,vegetarisch,lekker',
                _product_search: '  kip   wrap ',
            },
            {
                allergens: ['gluten'],
                ingredients: ['kip'],
                labels: [DishLabel.Vegetarian, DishLabel.Spicy],
                word: 'kip wrap',
            },
        ],
    ])('%s %o', (path, parameters, expected) => {
        expect(read(path, parameters)).toEqual({ ...EVERYTHING, ...expected });
    });

    it('starts with the term of its own page', () => {
        expect(read('/product-category/pizza/').categories).toEqual(['pizza']);
        expect(read('/ingredient/kip/').ingredients).toEqual(['kip']);
        expect(read('/allergen/gluten/').allergens).toEqual([]);
        expect(
            read('/product-tag/pittig/', { _product_labels: 'pittig' }).labels,
        ).toEqual([]);
    });

    it('knows no place for an unknown term', () => {
        expect(placeOfPath('/allergen/onbekend/', BOOK)).toBeNull();
        expect(placeOfPath('/kennisbank/pizza/', BOOK)).toBeNull();
    });
});

describe('the one right address', () => {
    it.each<[string, SearchParams, string]>([
        [
            '/producten/',
            { _paged: '2', _product_category: 'pizza' },
            '/product-category/pizza/?_paged=2',
        ],
        [
            '/producten/',
            { _product_category: 'dranken' },
            '/product-category/drinken/',
        ],
        [
            '/product-category/pizza/',
            { _product_category: 'pizza,drinken' },
            '/producten/?_product_category=pizza,drinken',
        ],
        [
            '/producten/',
            { '_product_labels[]': 'pittig', utm_source: 'qr' },
            '/producten/?_product_labels=pittig&utm_source=qr',
        ],
        [
            '/ingredient/kip/',
            { _product_category: 'pizza' },
            '/product-category/pizza/?_product_ingredients=kip',
        ],
        ['/producten/', { _product_category: 'weg' }, '/producten/'],
    ])('%s %o', (path, parameters, expected) => {
        expect(correct(path, parameters)).toBe(expected);
    });

    it.each<[string, SearchParams]>([
        ['/producten/', {}],
        ['/producten', { _product_search: '' }],
        ['/product-category/pizza/', { _paged: '3' }],
        [
            '/producten/',
            { _product_category: 'drinken,nagerechten', utm_source: 'qr' },
        ],
        ['/ingredient/kip/', { _product_labels: 'pittig' }],
        ['/allergen/gluten/', { _product_category: 'pizza' }],
    ])('leaves %s %o alone', (path, parameters) => {
        expect(correct(path, parameters)).toBeNull();
    });

    it('turns a page that is too high into the last one', () => {
        expect(correct('/producten/', { _paged: '40' }, 4)).toBe(
            '/producten/?_paged=4',
        );
        expect(correct('/producten/', { _paged: '40' }, 1)).toBe('/producten/');
    });
});

it('reads back every address it writes', () => {
    const selections: Selection[] = [
        inCategories({ word: 'kip & kaas' }, ['drinken', 'nagerechten']),
        { ...EVERYTHING, ingredients: ['kip'], labels: [DishLabel.Spicy] },
        read('/diet/vegetarisch/', { _product_category: 'pizza' }),
    ];
    for (const selection of selections) {
        expect(selectionAt(addressOfSelection(selection, BOOK), BOOK)).toEqual(
            selection,
        );
    }
});

describe('the address in another language', () => {
    it.each(['/product-category/napoje/', '/product-category/drinken/'])(
        'is one place at %s, with its own word outside',
        (path) => {
            const selection = selectionAt(path, IN_POLISH);
            expect(selection.categories).toEqual(['drinken']);
            expect(addressOfSelection(selection, IN_POLISH)).toBe(
                '/product-category/napoje/',
            );
        },
    );

    it('keeps the filter that every language knows', () => {
        const both = inCategories(EVERYTHING, ['drinken', 'nagerechten']);
        expect(
            decodeURIComponent(addressOfSelection(both, IN_POLISH)),
        ).toContain('drinken,nagerechten');
    });
});
