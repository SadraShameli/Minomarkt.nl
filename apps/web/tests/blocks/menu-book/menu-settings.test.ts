import { CategoryPlace } from '@minomarkt/shared/values/catalogue';
import { MENU } from '@minomarkt/web/tests/features/menu/catalogue/examples';
import { blockOf } from '@minomarkt/web/tests/views/page';
import { describe, expect, it } from 'vitest';

import { menuSettings } from '~/blocks/menu-book/menu-settings';
import { cardCategories } from '~/features/menu/card/card-data';

function book(values: Readonly<Record<string, unknown>> = {}) {
    return blockOf('menu-book', values);
}

function row(category: string, values: object = {}) {
    return {
        category,
        columnGroup: null,
        dishes: null,
        extraGroups: null,
        id: category,
        isTall: false,
        ...values,
    };
}

function shown(
    values: Readonly<Record<string, unknown>>,
    menu = MENU,
): string[] {
    return cardCategories(menu, menuSettings(book(values)), 'nl').map(
        ({ address }) => address,
    );
}

const AUTOMATIC = shown({});

describe('the settings of the menu card', () => {
    it('are automatic from the start', () => {
        expect(menuSettings(book())).toEqual({
            categories: null,
            showsAllergens: true,
            showsIngredients: true,
        });
        expect(
            menuSettings(
                book({
                    categories: [row('drinken')],
                    selectionMode: 'automatic',
                    showAllergens: false,
                    showIngredients: false,
                }),
            ),
        ).toEqual({
            categories: null,
            showsAllergens: false,
            showsIngredients: false,
        });
    });

    it('hold what the owner chose', () => {
        const values = {
            categories: [
                row('drinken', {
                    columnGroup: 'size',
                    dishes: ['cola'],
                    extraGroups: ['sauce'],
                }),
                row('pizza'),
            ],
            selectionMode: 'manual',
        };
        expect(menuSettings(book(values)).categories).toEqual([
            {
                categoryId: 'drinken',
                columnGroupId: 'size',
                dishIds: ['cola'],
                extraGroupIds: ['sauce'],
            },
            {
                categoryId: 'pizza',
                columnGroupId: null,
                dishIds: [],
                extraGroupIds: [],
            },
        ]);
    });

    it('put a category that is not in the list at the end', () => {
        const categories = shown({
            categories: [row('nagerechten')],
            selectionMode: 'manual',
        });
        expect(categories[0]).toBe('nagerechten');
        expect(categories.toSorted()).toEqual(AUTOMATIC.toSorted());
    });

    it.each([
        ['a category that is gone', row('weg')],
        ['a row without a category', row('')],
    ])('skip %s', (_name, gone) => {
        expect(shown({ categories: [gone], selectionMode: 'manual' })).toEqual(
            AUTOMATIC,
        );
    });

    it('skip a choice group that is gone', () => {
        const lost = { columnGroup: 'weg', extraGroups: ['weg'] };
        expect(
            shown({
                categories: [row('pizza', lost)],
                selectionMode: 'manual',
            }),
        ).toEqual(AUTOMATIC);
    });

    it('never show a category with "Hier niet tonen"', () => {
        const menu = {
            ...MENU,
            categories: MENU.categories.map((category) => ({
                ...category,
                hiddenPlaces:
                    category.id === 'drinken' ? [CategoryPlace.Menu] : [],
            })),
        };
        for (const values of [
            {},
            { categories: [row('drinken')], selectionMode: 'manual' },
        ]) {
            expect(shown(values, menu)).not.toContain('drinken');
        }
    });
});
