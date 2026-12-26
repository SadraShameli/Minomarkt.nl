import { describe, expect, it } from 'vitest';

import {
    SCREEN_FORMATS,
    type ScreenFormat,
} from '~/features/menu-designs/format/screen-format';
import {
    extraPages,
    extraScreens,
} from '~/features/menu-designs/kit/overflow';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

import { sampleItem, sizes } from '../../menu/sample-item';

const BUSINESS = {
    addressLine: 'Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
    deliveryService: 'Thuisbezorgd',
    deliveryUrl: '',
    email: 'info@example.test',
    locality: '',
    logo: null,
    name: 'Voorbeeld',
    openingGroups: [],
    phone: '020 123 4567',
    siteHost: 'shop.example.test',
    storePhoto: null,
    streetAndCity: 'Voorbeeldstraat 1, Voorbeeldstad',
};

function dishes(
    name: string,
    count: number,
    changes: Partial<MenuItem> = {},
): MenuItem[] {
    return Array.from({ length: count }, (_, place) =>
        sampleItem(`${name}-${place + 1}`, changes),
    );
}

function menuOf(lists: Readonly<Record<string, readonly MenuItem[]>>) {
    return indexMenu({
        business: BUSINESS,
        categories: Object.entries(lists).map(([name, items]) => ({
            description: '',
            id: name,
            image: null,
            itemIds: items.map(({ id }) => id),
            name,
        })),
        items: Object.values(lists).flat(),
    });
}

function format(columns: number, rowsPerColumn: number): ScreenFormat {
    return {
        ...SCREEN_FORMATS.a4Portrait,
        extraPage: { columns, rowsPerColumn },
    };
}

function placement(placed: string[] = [], boxed: string[] = []) {
    return {
        boxedDishes: new Set(boxed),
        placedCategories: new Set(placed),
    };
}

function countsOf(pages: ReturnType<typeof extraPages>): number[][] {
    return pages.flatMap(({ columns }) =>
        columns.map((column) => column.map(({ items }) => items.length)),
    );
}

describe('extra pages', () => {
    it('gives none when every category has a place', () => {
        const menu = menuOf({ Pizza: dishes('pizza', 3) });
        expect(
            extraScreens({
                format: SCREEN_FORMATS.a4Portrait,
                menu,
                placement: placement(['Pizza']),
            }),
        ).toEqual([]);
    });

    it('gives none for a category that stands in a box as a whole', () => {
        const menu = menuOf({ Box: dishes('box', 2) });
        expect(
            extraPages({
                format: format(1, 10),
                menu,
                placement: placement([], ['box-1', 'box-2']),
            }),
        ).toEqual([]);
    });

    it('makes a page by itself for a new category', () => {
        const menu = menuOf({
            Nieuw: dishes('nieuw', 2),
            Pizza: dishes('pizza', 3),
        });
        const screens = extraScreens({
            format: SCREEN_FORMATS.a4Portrait,
            menu,
            placement: placement(['Pizza']),
        });
        expect(screens.map(({ key, title }) => ({ key, title }))).toEqual([
            { key: 'meer-1', title: 'Nieuw' },
        ]);
    });

    it('divides one long category over two columns', () => {
        const pages = extraPages({
            format: format(2, 11.5),
            menu: menuOf({ Pizza: dishes('pizza', 15) }),
            placement: placement(),
        });
        expect(pages).toHaveLength(1);
        expect(countsOf(pages)).toEqual([[10], [5]]);
        expect(
            pages[0]?.columns.map(([section]) => section?.isContinued),
        ).toEqual([false, true]);
    });

    it('keeps at least 3 dishes under a new title', () => {
        const pages = extraPages({
            format: format(2, 10),
            menu: menuOf({
                Pizza: dishes('pizza', 5),
                Snacks: dishes('snacks', 9),
            }),
            placement: placement(),
        });
        expect(countsOf(pages)).toEqual([[5], [7], [2]]);
    });

    it('keeps at least 2 dishes for the next column', () => {
        const pages = extraPages({
            format: format(2, 11.5),
            menu: menuOf({ Pizza: dishes('pizza', 11) }),
            placement: placement(),
        });
        expect(countsOf(pages)).toEqual([[9], [2]]);
    });

    it('gives drinks little room and never divides them', () => {
        const pages = extraPages({
            drinks: new Set(['Dranken']),
            format: format(2, 10),
            menu: menuOf({
                Dranken: dishes('dranken', 20),
                Pizza: dishes('pizza', 3),
            }),
            placement: placement(),
        });
        expect(countsOf(pages)).toEqual([[20], [3]]);
        expect(pages[0]?.columns[0]?.[0]?.isDrinks).toBe(true);
    });

    it('gives dishes with sizes more room', () => {
        const pages = extraPages({
            format: format(1, 11.5),
            menu: menuOf({
                Pizza: dishes('pizza', 8, {
                    options: sizes('Klein', 'Groot'),
                }),
            }),
            placement: placement(),
        });
        expect(countsOf(pages)).toEqual([[5], [3]]);
        expect(pages).toHaveLength(2);
    });
});
