import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import {
    BreadcrumbKind,
    breadcrumbNode,
    breadcrumbOf,
    type BreadcrumbPage,
    categoriesAbove,
    type Crumb,
} from '~/features/findability/breadcrumb';

const SITE = 'https://shop.example.test';
const site = { locale: Locale.Dutch, siteAddress: SITE };

const home: Crumb = { address: '/', name: 'Home' };
const orderPage: Crumb = { address: '/producten/', name: 'Eten bestellen' };
const start = { homeName: 'Home', orderPage };
const pizzas: Crumb = { address: '/product-category/pizzas/', name: 'Pizza’s' };
const dish: Crumb = { address: '/product/pizza-test/', name: 'Pizza Test' };
const packages: Crumb = { address: '/pakketten/', name: 'Pakketten' };
const familyBox: Crumb = {
    address: '/pakketten/familiebox/',
    name: 'Familiebox',
};
const articles: Crumb = { address: '/kennisbank/', name: 'Kennisbank' };
const article: Crumb = {
    address: '/kennisbank/wat-is-lahmacun/',
    name: 'Wat is lahmacun?',
};
const contact: Crumb = { address: '/contact/', name: 'Contact' };
const spicy: Crumb = { address: '/product-tag/pittig/', name: 'Pittig' };
const milk: Crumb = { address: '/allergen/melk/', name: 'Melk' };

const PATHS: readonly (readonly [string, BreadcrumbPage, readonly Crumb[]])[] =
    [
        [
            'a dish',
            {
                current: dish,
                firstCategory: pizzas,
                kind: BreadcrumbKind.Dish,
            },
            [home, orderPage, pizzas, dish],
        ],
        [
            'a dish without a category',
            { current: dish, firstCategory: null, kind: BreadcrumbKind.Dish },
            [home, orderPage, dish],
        ],
        [
            'a category',
            { above: [], current: pizzas, kind: BreadcrumbKind.Category },
            [home, orderPage, pizzas],
        ],
        [
            'a category below another one',
            {
                above: [pizzas],
                current: {
                    address: '/product-category/calzone/',
                    name: 'Calzone',
                },
                kind: BreadcrumbKind.Category,
            },
            [
                home,
                orderPage,
                pizzas,
                { address: '/product-category/calzone/', name: 'Calzone' },
            ],
        ],
        [
            'a tag',
            { current: spicy, kind: BreadcrumbKind.Tag },
            [home, orderPage, spicy],
        ],
        [
            'a term',
            { current: milk, kind: BreadcrumbKind.Term },
            [home, orderPage, milk],
        ],
        [
            'a package',
            {
                current: familyBox,
                kind: BreadcrumbKind.Package,
                packagesPage: packages,
            },
            [home, packages, familyBox],
        ],
        [
            'an article',
            {
                articlesPage: articles,
                current: article,
                kind: BreadcrumbKind.Article,
            },
            [home, articles, article],
        ],
    ];

describe('the breadcrumb', () => {
    it.each(PATHS)(
        'leaves %s itself out on the page only',
        (_name, page, path) => {
            const { crumbs, links } = breadcrumbOf(page, start);
            expect(crumbs).toEqual(path);
            expect(links).toEqual(path.slice(0, -1));
        },
    );

    it.each<readonly [string, BreadcrumbPage, Crumb]>([
        [
            'a page',
            { above: [], current: contact, kind: BreadcrumbKind.Page },
            contact,
        ],
        [
            'the order page',
            { above: [], current: orderPage, kind: BreadcrumbKind.Page },
            orderPage,
        ],
        [
            'an article without a page of articles',
            {
                articlesPage: null,
                current: article,
                kind: BreadcrumbKind.Article,
            },
            article,
        ],
    ])('names %s itself behind one link', (_name, page, current) => {
        const { crumbs, links } = breadcrumbOf(page, start);
        expect(crumbs).toEqual([home, current]);
        expect(links).toEqual([home, { address: null, name: current.name }]);
    });

    it('links to all dishes from a group of categories', () => {
        const { crumbs, links } = breadcrumbOf(
            { kind: BreadcrumbKind.CategoryGroup },
            start,
        );
        expect(crumbs).toEqual([home, orderPage]);
        expect(links).toEqual([home, orderPage]);
    });

    it('is not there on the home page', () => {
        const breadcrumb = breadcrumbOf(
            { kind: BreadcrumbKind.Home },
            start,
        );
        expect(breadcrumb).toEqual({ crumbs: [], links: [] });
        expect(breadcrumbNode(breadcrumb, site)).toBeNull();
    });
});

describe('the categories above a category', () => {
    const food = { address: 'eten', id: 'a', name: 'Eten', parentId: null };
    const pizza = { address: 'pizza', id: 'b', name: 'Pizza', parentId: 'a' };
    const calzone = {
        address: 'calzone',
        id: 'c',
        name: 'Calzone',
        parentId: 'b',
    };

    it('stand from the highest to the nearest', () => {
        expect(categoriesAbove(calzone, [calzone, pizza, food])).toEqual([
            { address: '/product-category/eten/', name: 'Eten' },
            { address: '/product-category/pizza/', name: 'Pizza' },
        ]);
        expect(categoriesAbove(food, [food, pizza])).toEqual([]);
    });

    it('end at one that is gone and at a circle', () => {
        expect(categoriesAbove(calzone, [pizza])).toEqual([
            { address: '/product-category/pizza/', name: 'Pizza' },
        ]);
        expect(
            categoriesAbove(pizza, [{ ...food, parentId: 'b' }, pizza]),
        ).toEqual([{ address: '/product-category/eten/', name: 'Eten' }]);
    });
});

describe('the breadcrumb for search engines', () => {
    it('has full addresses and the identity of today', () => {
        const breadcrumb = breadcrumbOf(
            { current: dish, firstCategory: null, kind: BreadcrumbKind.Dish },
            start,
        );
        expect(breadcrumbNode(breadcrumb, site)).toEqual({
            '@id': `${SITE}/product/pizza-test/#breadcrumb`,
            '@type': 'BreadcrumbList',
            itemListElement: [
                {
                    '@type': 'ListItem',
                    item: `${SITE}/`,
                    name: 'Home',
                    position: 1,
                },
                {
                    '@type': 'ListItem',
                    item: `${SITE}/producten/`,
                    name: 'Eten bestellen',
                    position: 2,
                },
                {
                    '@type': 'ListItem',
                    item: `${SITE}/product/pizza-test/`,
                    name: 'Pizza Test',
                    position: 3,
                },
            ],
        });
    });

    it('has the addresses and the first name of the language', () => {
        const breadcrumb = breadcrumbOf(
            { above: [], current: contact, kind: BreadcrumbKind.Page },
            { homeName: 'Startseite', orderPage },
        );
        expect(
            breadcrumbNode(breadcrumb, { ...site, locale: Locale.German }),
        ).toMatchObject({
            '@id': `${SITE}/de/contact/#breadcrumb`,
            itemListElement: [
                { item: `${SITE}/de`, name: 'Startseite' },
                { item: `${SITE}/de/contact/` },
            ],
        });
    });

    it('says nothing about a private page', () => {
        const breadcrumb = breadcrumbOf(
            {
                above: [],
                current: { address: '/winkelmail/', name: 'Winkelmail' },
                kind: BreadcrumbKind.Page,
            },
            start,
        );
        expect(breadcrumbNode(breadcrumb, site)).toBeNull();
    });
});
