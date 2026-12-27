import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { listNode } from '~/features/findability/structured-data/list';
import { menuNode } from '~/features/findability/structured-data/menu';
import {
    articleNode,
    questionsNode,
} from '~/features/findability/structured-data/pages';

import { facts as site, factsIn, SITE } from './facts';

function photo(name: string) {
    return {
        address: `/api/media/file/${name}.webp`,
        alternativeText: '',
        id: name,
    };
}

function category(id: string, changes: Partial<Category> = {}): Category {
    return {
        address: id,
        id,
        name: id,
        parentId: null,
        photo: null,
        text: '',
        ...changes,
    } as Category;
}

function dish(id: string, changes: Partial<Dish> = {}): Dish {
    return {
        address: id,
        availability: DishAvailability.Available,
        id,
        name: id,
        photo: null,
        terms: [],
        ...changes,
    } as Dish;
}

function shown(id: string, ...dishIds: string[]) {
    return {
        dishes: dishIds.map((dishId) => ({
            id: dishId,
            priceCents: 950,
            text: '',
        })),
        id,
    };
}

describe('the menu for search engines', () => {
    it('has each dish of the page with its price, state, diet and photo', () => {
        const menu = {
            categories: [
                category('kapsalon', { photo: photo('k'), text: ' Patat. ' }),
            ],
            dishes: [
                dish('klein', {
                    availability: DishAvailability.SoldOut,
                    photo: photo('klein'),
                    terms: ['halal', 'vegan', 'suikervrij'].map((address) => ({
                        address,
                        id: address,
                        kind: 'diet' as const,
                        name: address,
                        position: 0,
                        text: '',
                    })),
                }),
            ],
        };
        const page = [
            {
                dishes: [{ id: 'klein', priceCents: 950, text: 'Met kaas' }],
                id: 'kapsalon',
            },
        ];
        expect(menuNode(page, menu, site)).toEqual({
            '@id': `${SITE}/#menu`,
            '@type': 'Menu',
            hasMenuSection: [
                {
                    '@type': 'MenuSection',
                    description: 'Patat.',
                    hasMenuItem: [
                        {
                            '@type': 'MenuItem',
                            description: 'Met kaas',
                            image: `${SITE}/api/media/file/klein.webp`,
                            name: 'klein',
                            offers: {
                                '@type': 'Offer',
                                availability: 'https://schema.org/OutOfStock',
                                price: '9.50',
                                priceCurrency: 'EUR',
                            },
                            suitableForDiet: [
                                'https://schema.org/HalalDiet',
                                'https://schema.org/VeganDiet',
                            ],
                            url: `${SITE}/product/klein/`,
                        },
                    ],
                    image: `${SITE}/api/media/file/k.webp`,
                    name: 'kapsalon',
                },
            ],
            inLanguage: 'nl-NL',
            name: 'Menu van Mino Grill & Toast',
        });
    });

    it('says its language and name, also in Persian', () => {
        const menu = { categories: [category('a')], dishes: [dish('one')] };
        const node = menuNode(
            [shown('a', 'one')],
            menu,
            factsIn(Locale.Persian),
        );
        expect(node).toMatchObject({
            '@id': `${SITE}/#menu`,
            inLanguage: 'fa-IR',
            name: 'منوی Mino Grill & Toast',
        });
    });

    it('says only what the page shows', () => {
        const menu = {
            categories: [category('a'), category('b')],
            dishes: [dish('one'), dish('two')],
        };
        const node = menuNode(
            [
                {
                    dishes: [{ id: 'one', priceCents: null, text: '' }],
                    id: 'b',
                },
            ],
            menu,
            site,
        );
        expect(node?.hasMenuSection).toEqual([
            {
                '@type': 'MenuSection',
                hasMenuItem: [
                    {
                        '@type': 'MenuItem',
                        name: 'one',
                        url: `${SITE}/product/one/`,
                    },
                ],
                name: 'b',
            },
        ]);
        expect(menuNode([], menu, site)).toBeNull();
    });

    it('puts a category below the one above it', () => {
        const menu = {
            categories: [
                category('pizza'),
                category('calzone', { parentId: 'pizza' }),
                category('salade', { parentId: 'niet-getoond' }),
            ],
            dishes: [dish('one'), dish('two'), dish('three')],
        };
        const node = menuNode(
            [
                shown('pizza', 'one'),
                shown('calzone', 'two'),
                shown('salade', 'three'),
            ],
            menu,
            site,
        );
        expect(node?.hasMenuSection).toMatchObject([
            {
                hasMenuItem: [{ name: 'one' }],
                hasMenuSection: [
                    { hasMenuItem: [{ name: 'two' }], name: 'calzone' },
                ],
                name: 'pizza',
            },
            { hasMenuItem: [{ name: 'three' }], name: 'salade' },
        ]);
        expect(node?.hasMenuSection).toHaveLength(2);
    });
});

describe('a list for search engines', () => {
    it('has what the page shows, in order, and nothing private', () => {
        const url = `${SITE}/pakketten/`;
        expect(
            listNode(
                '/pakketten/',
                [
                    { address: '/pakketten/een/', name: 'Een' },
                    { address: '/winkelmail/', name: 'Winkelmail' },
                    { address: '/pakketten/twee/', name: 'Twee' },
                ],
                site,
            ),
        ).toEqual({
            '@id': `${url}#schema-webpage`,
            '@type': 'CollectionPage',
            isPartOf: { '@id': `${SITE}/#schema-website` },
            mainEntity: {
                '@type': 'ItemList',
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        name: 'Een',
                        position: 1,
                        url: `${url}een/`,
                    },
                    {
                        '@type': 'ListItem',
                        name: 'Twee',
                        position: 2,
                        url: `${url}twee/`,
                    },
                ],
            },
            publisher: { '@id': `${SITE}/#schema-publishing-organization` },
            url,
        });
    });

    it('is still a page when nothing is found', () => {
        expect(listNode('/producten/', [], site)).not.toHaveProperty(
            'mainEntity',
        );
    });
});

describe('an article for search engines', () => {
    it('has the shop as its author and no person', () => {
        const url = `${SITE}/kennisbank/lahmacun/`;
        const organization = {
            '@id': `${SITE}/#schema-publishing-organization`,
        };
        const article = {
            address: '/kennisbank/lahmacun/',
            date: '2027-01-04T11:00:00.000Z',
            isOutOfGoogle: false,
            photo: photo('lahmacun'),
            summary: 'Een dunne pizza.',
            title: 'Wat is lahmacun?',
            updatedAt: '2027-01-05T11:00:00.000Z',
            wordCount: 3,
        };
        expect(articleNode(article, site)).toEqual({
            '@id': `${url}#article`,
            '@type': 'Article',
            author: organization,
            dateModified: article.updatedAt,
            datePublished: article.date,
            description: article.summary,
            headline: article.title,
            image: `${SITE}/api/media/file/lahmacun.webp`,
            inLanguage: 'nl-NL',
            mainEntityOfPage: url,
            publisher: organization,
        });
        expect(
            articleNode({ ...article, photo: null }, site),
        ).not.toHaveProperty('image');
    });
});

describe('questions for search engines', () => {
    it('are the ones on the page', () => {
        expect(
            questionsNode([{ answer: ' Ja. ', question: 'Is het halal?' }]),
        ).toEqual({
            '@type': 'FAQPage',
            mainEntity: [
                {
                    '@type': 'Question',
                    acceptedAnswer: { '@type': 'Answer', text: 'Ja.' },
                    name: 'Is het halal?',
                },
            ],
        });
        expect(questionsNode([])).toBeNull();
    });
});
