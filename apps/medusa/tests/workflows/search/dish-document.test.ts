import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { DishAvailability, TermKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import { menuDocuments } from '~/workflows/search/dish-document';

import { makeCategory, makeMenu, makePackage } from './examples';

function makeTerm(kind: TermKind, name: string): Term {
    return {
        id: name,
        kind,
        name,
        address: name,
        text: '',
        position: 0,
    };
}

function photo(address: string) {
    return { id: address, address, alternativeText: '' };
}

describe('the documents of the menu', () => {
    it('hold a whole dish', () => {
        const [document] = menuDocuments(
            makeMenu({
                categories: [makeCategory('wraps', { name: 'Wraps' })],
                dishes: [
                    makeDish('prod_1', {
                        address: 'wrap-kipshoarma',
                        name: 'Wrap kipshoarma',
                        text: 'Met knoflooksaus',
                        description: 'Vers van de grill.',
                        categoryIds: ['wraps', 'inactive'],
                        photo: photo('/media/wrap.jpg'),
                        terms: [
                            makeTerm(TermKind.Ingredient, 'Kip'),
                            makeTerm(TermKind.Allergen, 'Gluten'),
                            makeTerm(TermKind.Diet, 'Halal'),
                        ],
                        tags: [
                            {
                                id: 'tag',
                                name: 'Pittig',
                                address: 'pittig',
                                titleLanguages: [],
                            },
                        ],
                        salesRank: 3,
                    }),
                ],
            }),
        );
        expect(document).toEqual({
            id: 'prod_1',
            group: 'products',
            groupTitle: 'Gerechten',
            title: 'Wrap kipshoarma',
            dishName: 'Wrap kipshoarma',
            titleWords: [
                'shoarma',
                'kip',
                'kipwrap',
                'chicken',
                'shawarma',
                'sjoarma',
                'wraps',
                'durum',
            ],
            excerpt: 'Met knoflooksaus',
            excerptWords: ['saus'],
            content: 'Vers van de grill.',
            categories: ['Gluten', 'Halal', 'Kip', 'Pittig', 'Wraps'],
            categoryWords: [
                'chicken',
                'wrap',
                'durum',
                'pittige',
                'spicy',
                'pikant',
                'jalapeno',
            ],
            url: '/product/wrap-kipshoarma/',
            image: '/media/wrap.jpg',
            weight: 2,
            salesRank: 3,
        });
    });

    it('hold a drink without texts, photo or sales', () => {
        expect(
            menuDocuments(
                makeMenu({
                    dishes: [
                        makeDish('prod_2', {
                            address: 'cola',
                            name: 'Cola',
                            searchDescription: 'Koude cola bij je eten',
                        }),
                    ],
                }),
            ),
        ).toEqual([
            {
                id: 'prod_2',
                group: 'products',
                groupTitle: 'Gerechten',
                title: 'Cola',
                dishName: 'Cola',
                titleWords: [],
                excerpt: 'Koude cola bij je eten',
                excerptWords: [],
                content: 'Koude cola bij je eten',
                categories: [],
                categoryWords: [],
                url: '/product/cola/',
                image: null,
                weight: 2,
                salesRank: null,
            },
        ]);
    });

    it('hold a package, with its square photo first', () => {
        expect(
            menuDocuments(
                makeMenu({
                    packages: [
                        makePackage('prod_3', {
                            address: 'pakket-tandem',
                            name: 'Pakket Tandem',
                            subtitle: 'Voor twee',
                            photo: photo('/media/wide.jpg'),
                            squarePhoto: photo('/media/square.jpg'),
                            salesRank: 1,
                        }),
                    ],
                }),
            ),
        ).toEqual([
            {
                id: 'prod_3',
                group: 'bundles',
                groupTitle: 'Pakketten',
                title: 'Pakket Tandem',
                dishName: 'Pakket Tandem',
                titleWords: ['pakketten', 'deal', 'menu', 'aanbieding'],
                excerpt: 'Voor twee',
                excerptWords: [],
                content: 'Voor twee',
                categories: [],
                categoryWords: ['pakket', 'deal', 'menu', 'aanbieding'],
                url: '/pakketten/pakket-tandem/',
                image: '/media/square.jpg',
                weight: 2,
                salesRank: 1,
            },
        ]);
    });

    it('leave out a hidden dish and keep one that is off', () => {
        const documents = menuDocuments(
            makeMenu({
                dishes: [
                    makeDish('hidden', { hiddenFromList: true }),
                    makeDish('off', {
                        availability: DishAvailability.SoldOut,
                    }),
                ],
            }),
        );
        expect(documents.map(({ id }) => id)).toEqual(['off']);
    });

    it('shorten a long description to 24 words', () => {
        const words = Array.from({ length: 30 }, (_, index) => `w${index}`);
        const [document] = menuDocuments(
            makeMenu({
                dishes: [makeDish('long', { description: words.join(' ') })],
            }),
        );
        expect(document?.excerpt).toBe(`${words.slice(0, 24).join(' ')}…`);
        expect(document?.content).toBe(words.join(' '));
        expect(document?.excerptWords).toEqual([]);
    });
});
