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
            { categorie: 'drinken,nagerechten' },
            { categories: ['drinken', 'nagerechten'] },
        ],
        [
            '/producten/',
            { categorie: ['drinken', 'nagerechten'] },
            { categories: ['drinken', 'nagerechten'] },
        ],
        [
            '/producten/',
            { categorie: 'drinken,weg' },
            { categories: ['drinken'] },
        ],
        [
            '/producten/',
            {
                allergeen: 'gluten,onbekend',
                ingredient: 'kip,kip,ei',
                kenmerk: 'pittig,vegetarisch,lekker',
                zoek: '  kip   wrap ',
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
        expect(read('/categorie/pizza/').categories).toEqual(['pizza']);
        expect(read('/ingredient/kip/').ingredients).toEqual(['kip']);
        expect(read('/allergeen/gluten/').allergens).toEqual([]);
        expect(
            read('/kenmerk/pittig/', { kenmerk: 'pittig' }).labels,
        ).toEqual([]);
    });

    it('knows no place for an unknown term', () => {
        expect(placeOfPath('/allergeen/onbekend/', BOOK)).toBeNull();
        expect(placeOfPath('/kennisbank/pizza/', BOOK)).toBeNull();
    });
});

describe('the one right address', () => {
    it.each<[string, SearchParams, string]>([
        [
            '/producten/',
            { pagina: '2', categorie: 'pizza' },
            '/categorie/pizza/?pagina=2',
        ],
        [
            '/producten/',
            { categorie: 'drinken' },
            '/categorie/drinken/',
        ],
        [
            '/categorie/pizza/',
            { categorie: 'pizza,drinken' },
            '/producten/?categorie=pizza,drinken',
        ],
        [
            '/producten/',
            { kenmerk: ['pittig'], utm_source: 'qr' },
            '/producten/?kenmerk=pittig&utm_source=qr',
        ],
        [
            '/ingredient/kip/',
            { categorie: 'pizza' },
            '/categorie/pizza/?ingredient=kip',
        ],
        ['/producten/', { categorie: 'weg' }, '/producten/'],
    ])('%s %o', (path, parameters, expected) => {
        expect(correct(path, parameters)).toBe(expected);
    });

    it.each<[string, SearchParams]>([
        ['/producten/', {}],
        ['/producten', { zoek: '' }],
        ['/categorie/pizza/', { pagina: '3' }],
        [
            '/producten/',
            { categorie: 'drinken,nagerechten', utm_source: 'qr' },
        ],
        ['/ingredient/kip/', { kenmerk: 'pittig' }],
        ['/allergeen/gluten/', { categorie: 'pizza' }],
    ])('leaves %s %o alone', (path, parameters) => {
        expect(correct(path, parameters)).toBeNull();
    });

    it('turns a page that is too high into the last one', () => {
        expect(correct('/producten/', { pagina: '40' }, 4)).toBe(
            '/producten/?pagina=4',
        );
        expect(correct('/producten/', { pagina: '40' }, 1)).toBe('/producten/');
    });
});

it('reads back every address it writes', () => {
    const selections: Selection[] = [
        inCategories({ word: 'kip & kaas' }, ['drinken', 'nagerechten']),
        { ...EVERYTHING, ingredients: ['kip'], labels: [DishLabel.Spicy] },
        read('/dieet/vegetarisch/', { categorie: 'pizza' }),
    ];
    for (const selection of selections) {
        expect(selectionAt(addressOfSelection(selection, BOOK), BOOK)).toEqual(
            selection,
        );
    }
});

describe('the address in another language', () => {
    it.each(['/categorie/napoje/', '/categorie/drinken/'])(
        'is one place at %s, with its own word outside',
        (path) => {
            const selection = selectionAt(path, IN_POLISH);
            expect(selection.categories).toEqual(['drinken']);
            expect(addressOfSelection(selection, IN_POLISH)).toBe(
                '/categorie/napoje/',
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
