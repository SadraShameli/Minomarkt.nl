import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { describe, expect, it } from 'vitest';

import { insideLayout } from '~/features/menu-designs/designs/trifold/inside-layout';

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

    it('gives every category a column, also when all are full', () => {
        const names = ['a', 'b', 'c', 'd', 'e'];
        const menu = menuOf(
            Object.fromEntries(
                names.map((name) => [name, dishes(name, 25, LONG)]),
            ),
        );

        expect(insideLayout(menu, NO_LISTS)).toMatchObject({
            flap: ['d'],
            left: ['a', 'e'],
            middle: ['c'],
            right: ['b'],
        });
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
