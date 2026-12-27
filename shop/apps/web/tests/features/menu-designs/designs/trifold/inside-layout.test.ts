import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { describe, expect, it } from 'vitest';

import { insideLayout } from '~/features/menu-designs/designs/trifold/inside-layout';
import { unplacedCategories } from '~/features/menu-designs/kit/overflow';

import { dishes, menuOf, NO_LISTS } from './sample-trifold';

const LONG = { description: 'Voorbeeld' };

describe('insideLayout', () => {
    it('leaves every category in its own column when all fits', () => {
        const menu = menuOf({
            burgers: dishes('burgers', 5, LONG),
            grill: dishes('grill', 5, LONG),
            pizza: dishes('pizza', 5, LONG),
            snacks: dishes('snacks', 5, LONG),
        });

        expect(
            insideLayout(menu, {
                ...NO_LISTS,
                trifold_flap_categories: ['snacks'],
                trifold_left_categories: ['pizza'],
                trifold_middle_categories: ['grill'],
                trifold_right_categories: ['burgers'],
            }),
        ).toMatchObject({
            flap: ['snacks'],
            left: ['pizza'],
            middle: ['grill'],
            right: ['burgers'],
            shortLists: [],
        });
    });

    it('moves what does not fit to the emptiest column', () => {
        const menu = menuOf({
            pizza: dishes('pizza', 20, LONG),
            special: dishes('special', 20, LONG),
        });

        expect(
            insideLayout(menu, {
                ...NO_LISTS,
                trifold_left_categories: ['pizza', 'special'],
            }),
        ).toMatchObject({
            left: ['pizza'],
            middle: [],
            right: ['special'],
        });
    });

    it('keeps one category that is too long for its column', () => {
        const menu = menuOf({ pizza: dishes('pizza', 80, LONG) });

        expect(
            insideLayout(menu, {
                ...NO_LISTS,
                trifold_left_categories: ['pizza'],
            }).left,
        ).toEqual(['pizza']);
    });

    it('fills an empty column with a category nobody chose', () => {
        const menu = menuOf({
            grill: dishes('grill', 3, LONG),
            pizza: dishes('pizza', 3, LONG),
        });

        expect(
            insideLayout(menu, {
                ...NO_LISTS,
                trifold_left_categories: ['pizza'],
            }),
        ).toMatchObject({ left: ['pizza'], middle: [], right: ['grill'] });
    });

    it('puts long lists of names and prices on the outside', () => {
        const menu = menuOf({
            drinks: dishes('drinks', 8),
            sauces: dishes('sauces', 7),
        });

        expect(insideLayout(menu, NO_LISTS)).toMatchObject({
            left: ['sauces'],
            shortLists: ['drinks'],
        });
    });

    it('leaves a category without room for an extra page', () => {
        const names = ['a', 'b', 'c', 'd', 'e'];
        const menu = menuOf(
            Object.fromEntries(
                names.map((name) => [name, dishes(name, 25, LONG)]),
            ),
        );
        const layout = insideLayout(menu, NO_LISTS);

        expect(layout).toMatchObject({
            flap: ['d'],
            left: ['a'],
            middle: ['c'],
            right: ['b'],
        });
        expect(unplacedCategories(menu, layout).map(({ id }) => id)).toEqual([
            'e',
        ]);
    });

    it('does not place a category whose dishes are all in a box', () => {
        const menu = menuOf({ box: [sampleItem('box-1')] });
        const layout = insideLayout(menu, {
            ...NO_LISTS,
            trifold_right_box_products: ['box-1'],
        });

        expect(layout.boxedDishes).toEqual(new Set(['box-1']));
        expect(layout.right).toEqual([]);
    });
});
