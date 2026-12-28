import type { Category, Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    CategoryPlace,
    DishAvailability,
    DishUnit,
} from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings/names';
import { dishGroups } from '~/views/home/dish-groups';

const PHOTO = { address: '/pizza.webp', alternativeText: '', id: '1' };

function dish(id: string, changes: Partial<Dish> = {}): Dish {
    return {
        address: id,
        availability: DishAvailability.Available,
        categoryIds: [],
        depositCents: 0,
        googleId: id,
        hasChoices: false,
        hiddenFromList: false,
        id,
        labels: [],
        name: id,
        offer: null,
        onePerOrder: false,
        photo: PHOTO,
        position: 0,
        preorder: null,
        priceCents: 1000,
        priceFrom: false,
        requiredCents: 0,
        rating: null,
        terms: [],
        text: '',
        unit: DishUnit.Piece,
        ...changes,
    } as Dish;
}

function category(id: string, changes: Partial<Category> = {}): Category {
    return {
        address: id,
        hiddenPlaces: [],
        homePosition: null,
        id,
        kind: null,
        name: `Naam ${id}`,
        parentId: null,
        position: 0,
        shortName: `Kort ${id}`,
        ...changes,
    } as Category;
}

function groupsOf(
    menu: Pick<Menu, 'categories' | 'dishes'>,
    favourites: readonly string[] = [],
) {
    return dishGroups(
        menu,
        favourites,
        translatorIn(Locale.Dutch, 'pages.home'),
    ).map(({ dishes, name }) => [name, dishes.map(({ id }) => id)]);
}

describe('the groups of dishes on the home page', () => {
    it('start with the favourites in the chosen order', () => {
        const dishes = [dish('a'), dish('b'), dish('c')];
        expect(
            groupsOf({ categories: [], dishes }, ['c', 'a', 'x', 'c']),
        ).toEqual([['Favorieten', ['c', 'a']]]);
    });

    it('have a drawing for the counter', () => {
        const groups = dishGroups(
            {
                categories: [category('burgers')],
                dishes: [dish('a', { categoryIds: ['burgers'] })],
            },
            ['a'],
            translatorIn(Locale.Dutch, 'pages.home'),
        );
        expect(groups.map(({ drawing }) => drawing)).toEqual([
            DrawingName.HeartPizza,
            DrawingName.DishPlatter,
        ]);
    });

    it('hold a dish once, also when two groups show it', () => {
        const [favourites, burgers] = dishGroups(
            {
                categories: [category('burgers')],
                dishes: [dish('a', { categoryIds: ['burgers'] })],
            },
            ['a'],
            translatorIn(Locale.Dutch, 'pages.home'),
        );
        expect(burgers?.dishes[0]).toBe(favourites?.dishes[0]);
        expect(burgers?.dishes[0]).not.toHaveProperty('categoryIds');
    });

    it('leave out what is off, sold out, hidden or without photo', () => {
        const dishes = [
            dish('a', { availability: DishAvailability.SoldOut }),
            dish('b', { photo: null }),
            dish('c', { hiddenFromList: true }),
            dish('d', { availability: DishAvailability.NoPrice }),
        ];
        const ids = dishes.map(({ id }) => id);
        expect(groupsOf({ categories: [], dishes }, ids)).toEqual([]);
        expect(
            groupsOf({ categories: [], dishes: [...dishes, dish('e')] }, [
                ...ids,
                'e',
            ]),
        ).toEqual([['Favorieten', ['e']]]);
    });

    it('have at most 6 dishes, counted after the skipped ones', () => {
        const dishes = Array.from({ length: 9 }, (_, place) =>
            dish(String(place), {
                categoryIds: ['burgers'],
                photo: place === 0 ? null : PHOTO,
                position: place,
            }),
        );
        expect(groupsOf({ categories: [category('burgers')], dishes })).toEqual(
            [['Kort burgers', ['1', '2', '3', '4', '5', '6']]],
        );
    });

    it('follow the place on the home page, then the menu', () => {
        const names = ['a', 'b', 'c', 'd'];
        const places = [null, 2, null, 1];
        const categories = names.map((id, position) =>
            category(id, { homePosition: places[position] ?? null, position }),
        );
        const dishes = names.map((id) =>
            dish(`dish-${id}`, {
                categoryIds: [id],
            }),
        );
        expect(groupsOf({ categories, dishes }).map(([name]) => name)).toEqual([
            'Kort d',
            'Kort b',
            'Kort a',
            'Kort c',
        ]);
    });

    it('leave out a category that is hidden here or has no dishes', () => {
        const categories = [
            category('a', { hiddenPlaces: [CategoryPlace.Home] }),
            category('b', { hiddenPlaces: [CategoryPlace.Menu] }),
            category('c'),
        ];
        const dishes = [
            dish('1', { categoryIds: ['a'] }),
            dish('2', { categoryIds: ['b'] }),
        ];
        expect(groupsOf({ categories, dishes })).toEqual([['Kort b', ['2']]]);
    });

    it('make one group of every kind of pizza', () => {
        const pizza = { kind: CategoryKind.Pizza };
        const categories = [
            category('vlees', { ...pizza, homePosition: 5 }),
            category('burgers', { homePosition: 3 }),
            category('vis', { ...pizza, homePosition: 1 }),
        ];
        const dishes = [
            dish('1', { categoryIds: ['vlees'], position: 2 }),
            dish('2', { categoryIds: ['vis'], position: 1 }),
            dish('3', { categoryIds: ['burgers'] }),
        ];
        expect(groupsOf({ categories, dishes })).toEqual([
            ['Pizza’s', ['2', '1']],
            ['Kort burgers', ['3']],
        ]);
    });

    it('hold the dishes of the categories below', () => {
        const categories = [
            category('dranken'),
            category('fris', { parentId: 'dranken' }),
        ];
        const dishes = [dish('cola', { categoryIds: ['fris'] })];
        expect(groupsOf({ categories, dishes })).toEqual([
            ['Kort dranken', ['cola']],
        ]);
    });
});
