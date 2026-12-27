import { describe, expect, it } from 'vitest';

import { tableSettings } from '~/content/designs/table';
import { readDesignValues } from '~/features/menu-designs';
import { table } from '~/features/menu-designs/designs/table';
import { inTwoColumns } from '~/features/menu-designs/designs/table/kapsalon-card';

import { sampleItem, sizes } from '../menu/sample-item';
import { sampleMenu } from '../menu/sample-menu';
import { DUTCH_MENU } from '../words-in';

const GRILL = {
    'Mixed grill': [sampleItem('Kip'), sampleItem('Lam')],
};
const KAPSALON = { Kapsalon: [sampleItem('Kapsalon kip')] };

function sourceOf(
    lists: Parameters<typeof sampleMenu>[0],
    stored: Readonly<Record<string, readonly string[]>>,
) {
    const menu = sampleMenu(lists);
    return {
        menu,
        t: DUTCH_MENU.sheets,
        values: readDesignValues(tableSettings, stored, {
            categoryIds: new Set(menu.categories.map(({ id }) => id)),
            dishIds: new Set(
                Object.values(lists)
                    .flat()
                    .map(({ id }) => id),
            ),
        }),
    };
}

const BOTH = {
    table_grill_categories: ['Mixed grill'],
    table_kapsalon_categories: ['Kapsalon'],
};

describe('the table menu', () => {
    it('has two cards with the names of their categories', () => {
        const screens = table.screens?.(
            sourceOf({ ...GRILL, ...KAPSALON }, BOTH),
        );
        expect(screens?.map(({ key, title }) => [key, title])).toEqual([
            ['grill', 'Mixed grill'],
            ['kapsalon', 'Kapsalon'],
        ]);
    });

    it('keeps both cards without a category', () => {
        const screens = table.screens?.(sourceOf(GRILL, {}));
        expect(screens?.map(({ title }) => title)).toEqual([
            'Grillkaart',
            'Kapsalonkaart',
        ]);
    });

    it('names what is on it when something is not', () => {
        const lists = { ...GRILL, ...KAPSALON, Pizza: [sampleItem('Salami')] };
        expect(table.onlyKinds?.(sourceOf(lists, BOTH))).toEqual([
            'Mixed grill',
            'Kapsalon',
        ]);
    });

    it('names nothing when the whole menu is on it', () => {
        const lists = { ...GRILL, ...KAPSALON, Box: [sampleItem('Dönerbox')] };
        expect(
            table.onlyKinds?.(
                sourceOf(lists, {
                    ...BOTH,
                    table_kapsalon_box_products: ['Dönerbox'],
                }),
            ),
        ).toEqual([]);
    });
});

describe('the second list of the kapsalon card', () => {
    it('puts dishes with sizes last, under the right half', () => {
        const sized = sampleItem('groot', { options: sizes('S', 'L') });
        const single = ['a', 'b', 'c'].map((id) => sampleItem(id));
        const columns = inTwoColumns([sized, ...single]);
        expect(columns.map((items) => items.map(({ id }) => id))).toEqual([
            ['a', 'b'],
            ['c', 'groot'],
        ]);
    });
});
