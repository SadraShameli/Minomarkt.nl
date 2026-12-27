import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { sampleMenu } from '@minomarkt/web/tests/features/menu-designs/menu/sample-menu';
import { DUTCH_MENU } from '@minomarkt/web/tests/features/menu-designs/words-in';
import { describe, expect, it } from 'vitest';

import { cremeSettings } from '~/content/designs/creme';
import { readDesignValues } from '~/features/menu-designs';
import { creme } from '~/features/menu-designs/designs/creme';
import { placeCategories } from '~/features/menu-designs/designs/creme/placement';

const MENU = {
    Burgers: [sampleItem('Runderburger')],
    Dranken: [sampleItem('Cola')],
    'Gewone pizza': [sampleItem('Salami')],
    Kapsalon: [sampleItem('Kapsalon kip')],
    'Speciale pizza': [sampleItem('Mino')],
    Spareribs: [sampleItem('Ribs')],
};
type Name = keyof typeof MENU;

function sourceOf(
    names: readonly Name[],
    stored: Readonly<Record<string, readonly string[] | string>>,
) {
    const lists = Object.fromEntries(names.map((name) => [name, MENU[name]]));
    const menu = sampleMenu(lists);
    return {
        menu,
        t: DUTCH_MENU.sheets,
        values: readDesignValues(cremeSettings, stored, {
            categoryIds: new Set(names),
            dishIds: new Set(menu.items(names).map(({ id }) => id)),
        }),
    };
}

function shownIn(...given: Parameters<typeof sourceOf>) {
    return creme
        .screens?.(sourceOf(...given))
        .map(({ key, title }) => [key, title]);
}

describe('the screens of Crème', () => {
    it('leave out a screen without dishes', () => {
        expect(
            shownIn(['Speciale pizza', 'Burgers'], {
                creme_snacks_right_categories: ['Burgers'],
                creme_special_categories: ['Speciale pizza'],
            }),
        ).toEqual([
            ['speciale-pizzas', 'Speciale pizza'],
            ['snacks', 'Burgers'],
        ]);
    });

    it('take the title of the owner, or else the names', () => {
        const names: Name[] = ['Speciale pizza', 'Gewone pizza', 'Kapsalon'];
        expect(
            shownIn(names, {
                creme_classic_categories: ['Gewone pizza'],
                creme_classic_title: 'Uit de steenoven',
                creme_trio_one_left_categories: ['Kapsalon'],
                creme_trio_one_right_categories: ['Speciale pizza'],
            }),
        ).toEqual([
            ['pizzas', 'Uit de steenoven'],
            ['scherm-3', 'Kapsalon & Speciale pizza'],
        ]);
    });

    it('show the grill also with only chosen dishes', () => {
        expect(
            shownIn(['Spareribs'], {
                creme_grill_panel_products: ['Ribs'],
                creme_grill_title: 'Van de grill',
            }),
        ).toEqual([['grill', 'Van de grill']]);
    });

    it('put a category without a place on an extra screen', () => {
        expect(
            shownIn(['Kapsalon', 'Burgers'], {
                creme_trio_one_left_categories: ['Kapsalon'],
            }),
        ).toEqual([
            ['scherm-3', 'Kapsalon'],
            ['extra-1', 'Burgers'],
        ]);
    });
});

describe('the drinks of Crème', () => {
    const DRINKS = { creme_drinks_categories: ['Dranken'] };

    it('take the first free column of the last filled screen', () => {
        const { values } = sourceOf(['Kapsalon', 'Burgers', 'Dranken'], {
            ...DRINKS,
            creme_trio_one_left_categories: ['Kapsalon'],
            creme_trio_two_left_categories: ['Burgers'],
        });
        expect(
            placeCategories(values).trios.map(({ columns }) => columns),
        ).toEqual([
            [['Kapsalon'], [], []],
            [['Burgers'], ['Dranken'], []],
            [[], [], []],
        ]);
    });

    it('get an extra screen without a free column', () => {
        expect(
            shownIn(['Speciale pizza', 'Dranken'], {
                ...DRINKS,
                creme_special_categories: ['Speciale pizza'],
            }),
        ).toEqual([
            ['speciale-pizzas', 'Speciale pizza'],
            ['extra-1', 'Dranken'],
        ]);
    });

    it('stay where the owner put them', () => {
        const { values } = sourceOf(['Kapsalon', 'Dranken'], {
            ...DRINKS,
            creme_snacks_left_categories: ['Dranken'],
            creme_trio_one_left_categories: ['Kapsalon'],
        });
        expect(placeCategories(values).trios[0]?.columns).toEqual([
            ['Kapsalon'],
            [],
            [],
        ]);
    });
});
