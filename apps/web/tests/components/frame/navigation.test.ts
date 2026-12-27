import type {
    Category,
    Dish,
    Package,
    Photo,
} from '@minomarkt/shared/shapes/catalogue';
import { describe, expect, it } from 'vitest';

import {
    type HeaderMenu,
    isCurrent,
    navigationOf,
} from '~/components/frame/navigation';
import { LinkKind } from '~/content/fields/link';
import type { MenuItemView, MenuLinkView } from '~/server/content/menus';

const ORDER_PAGE = '/producten/';
const NO_MENU: HeaderMenu = { categories: [], dishes: [], packages: [] };

function photo(id: string): Photo {
    return { address: `/photos/${id}.webp`, alternativeText: '', id };
}

function link(
    address: string,
    { atBottom = false, picture = null as Photo | null } = {},
): MenuLinkView {
    return {
        atBottom,
        link: {
            address,
            id: null,
            kind: LinkKind.OwnAddress,
            look: null,
            newTab: false,
            text: address,
        },
        photo: picture,
    };
}

function item(
    address: string,
    changes: Partial<MenuItemView> = {},
): MenuItemView {
    const { atBottom: _, ...own } = link(address);
    return {
        ...own,
        children: [],
        overviewText: '',
        showMenuSections: false,
        showPackages: false,
        ...changes,
    };
}

function category(id: string, changes: Partial<Category> = {}): Category {
    return {
        address: `/product-category/${id}/`,
        bestSoldDishIds: [],
        hiddenPlaces: [],
        homePosition: null,
        id,
        parentId: null,
        kind: null,
        name: id,
        photo: null,
        position: 0,
        searchDescription: '',
        searchTitle: '',
        shortName: '',
        text: '',
        titleLanguages: [],
        updatedAt: '2027-01-02T09:00:00.000Z',
        ...changes,
    };
}

function dish(changes: Partial<Dish>): Dish {
    return {
        categoryIds: [],
        hiddenFromList: false,
        photo: null,
        position: 0,
        ...changes,
    } as Dish;
}

function packageOf(id: string, changes: Partial<Package> = {}): Package {
    return {
        address: `/pakketten/${id}/`,
        id,
        name: id,
        photo: photo(`wide-${id}`),
        position: 0,
        squarePhoto: photo(`square-${id}`),
        ...changes,
    } as Package;
}

function urlsOf(
    one: MenuItemView,
    menu: HeaderMenu = NO_MENU,
    sections = [
        { address: '/menu/#pizza', name: 'Pizza', photo: photo('pizza') },
    ],
): string[] {
    const [shown] = navigationOf({
        items: [one],
        menu,
        orderPage: ORDER_PAGE,
        overview: 'Bekijk alles',
        sections,
    });
    return shown?.links.map(({ url }) => url) ?? [];
}

describe('navigationOf', () => {
    it('gives an item without lower items no links', () => {
        expect(urlsOf(item('/catering/'))).toEqual([]);
    });

    it('puts links for the bottom last', () => {
        const children = [link('/last/', { atBottom: true }), link('/first/')];
        expect(urlsOf(item('/winkel/', { children }))).toEqual([
            '/first/',
            '/last/',
        ]);
    });

    it('shows the packages in order when the switch is on', () => {
        const packages = [
            packageOf('b', { position: 2 }),
            packageOf('a', { position: 1 }),
        ];
        const menu = { ...NO_MENU, packages };
        expect(urlsOf(item('/pakketten/'), menu)).toEqual([]);
        const [shown] = navigationOf({
            items: [item('/pakketten/', { showPackages: true })],
            menu,
            orderPage: ORDER_PAGE,
            overview: 'Bekijk alles',
            sections: [],
        });
        expect(shown?.layout).toBe('bundles');
        expect(shown?.links.map(({ photo: own }) => own?.id)).toEqual([
            'square-a',
            'square-b',
        ]);
    });

    it('shows a package once that a link names too', () => {
        const packages = ['a', 'b'].map((id) => packageOf(id));
        const children = [link('/pakketten/a/')];
        expect(
            urlsOf(item('/pakketten/', { children, showPackages: true }), {
                ...NO_MENU,
                packages,
            }),
        ).toEqual(['/pakketten/a/', '/pakketten/b/']);
    });

    it('shows the menu sections when the switch is on', () => {
        expect(urlsOf(item('/menu/'))).toEqual([]);
        expect(urlsOf(item('/menu/', { showMenuSections: true }))).toEqual([
            '/menu/#pizza',
        ]);
    });

    it('gives each menu section its photo', () => {
        const [shown] = navigationOf({
            items: [item('/menu/', { showMenuSections: true })],
            menu: NO_MENU,
            orderPage: ORDER_PAGE,
            overview: 'Bekijk alles',
            sections: [
                { address: '/menu/#kip', name: 'Kip', photo: photo('kip') },
            ],
        });
        expect(shown?.links[0]?.photo?.id).toBe('kip');
    });

    it('shows the square photo of a package that a link pictures', () => {
        const [shown] = navigationOf({
            items: [
                item('/winkel/', {
                    children: [link('/x/', { picture: photo('wide-a') })],
                }),
            ],
            menu: { ...NO_MENU, packages: [packageOf('a')] },
            orderPage: ORDER_PAGE,
            overview: 'Bekijk alles',
            sections: [],
        });
        expect(shown?.links[0]?.photo?.id).toBe('square-a');
    });

    it('uses "Bekijk alles" without an own text', () => {
        const texts = ['', '  ', 'Alle gerechten'].map(
            (overviewText) =>
                navigationOf({
                    items: [item('/winkel/', { overviewText })],
                    menu: NO_MENU,
                    orderPage: ORDER_PAGE,
                    overview: 'Bekijk alles',
                    sections: [],
                })[0]?.overview,
        );
        expect(texts).toEqual([
            'Bekijk alles',
            'Bekijk alles',
            'Alle gerechten',
        ]);
    });
});

describe('categories on the ordering page', () => {
    const menu: HeaderMenu = {
        categories: [
            category('wraps', { position: 3 }),
            category('pizza', { position: 1 }),
            category('kapsalon', { position: 2 }),
            category('leeg', { position: 4 }),
            category('geheim', { hiddenPlaces: ['header'], position: 5 }),
        ],
        dishes: [
            dish({ categoryIds: ['pizza'], position: 1 }),
            dish({
                categoryIds: ['pizza'],
                photo: photo('second'),
                position: 2,
            }),
            dish({ categoryIds: ['kapsalon', 'wraps', 'geheim'] }),
            dish({ categoryIds: ['leeg'], hiddenFromList: true }),
        ],
        packages: [],
    };

    it('adds those that no link names, with a dish and not hidden', () => {
        expect(urlsOf(item('/producten/'), menu)).toEqual([
            '/product-category/pizza/',
            '/product-category/kapsalon/',
            '/product-category/wraps/',
        ]);
        expect(urlsOf(item('/winkel/'), menu)).toEqual([]);
    });

    it('follows the chosen ordering page', () => {
        const items = [item('/producten/'), item('/eten/')];
        const shown = navigationOf({
            items,
            menu,
            orderPage: '/eten/',
            overview: 'Bekijk alles',
            sections: [],
        });
        expect(shown.map(({ layout }) => layout)).toEqual(['shop', 'dishes']);
        expect(shown[0]?.links).toEqual([]);
        expect(shown[1]?.links).toHaveLength(3);
    });

    it('leaves out a category that a link names', () => {
        const children = [
            link('/product-category/pizza'),
            link('/producten/?_product_category=wraps,kapsalon'),
        ];
        expect(urlsOf(item('/producten/', { children }), menu)).toEqual([
            '/product-category/pizza',
            '/producten/?_product_category=wraps,kapsalon',
        ]);
    });

    it('takes the photo of the first dish that has one', () => {
        const [shown] = navigationOf({
            items: [item('/producten/')],
            menu,
            orderPage: ORDER_PAGE,
            overview: 'Bekijk alles',
            sections: [],
        });
        expect(shown?.links.map(({ photo: own }) => own?.id ?? null)).toEqual([
            'second',
            null,
            null,
        ]);
    });
});

describe('isCurrent', () => {
    it.each([
        ['/menu/', '/menu/', true],
        ['/menu', '/menu/', true],
        ['/menu/#pizza', '/menu/', false],
        ['/producten/?_product_category=pizza', '/producten/', false],
        ['https://other.example.test/menu/', '/menu/', false],
    ])('compares %s with %s', (url, pathname, isSame) => {
        expect(isCurrent(url, pathname)).toBe(isSame);
    });
});
