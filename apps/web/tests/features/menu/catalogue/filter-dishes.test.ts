import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishLabel,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    bagDrawings,
    categoryGroups,
    categoryRows,
    chosenFilters,
    chosenGroup,
    groupAround,
    isActiveRow,
    shortKindName,
} from '~/features/menu/catalogue/category-rows';
import {
    catalogueFilters,
    dishCountText,
    dishesInOrder,
    filterDishes,
    listedDishes,
    sliceOf,
} from '~/features/menu/catalogue/filter-dishes';
import {
    catalogueBook,
    EVERYTHING,
    PlaceKind,
    type Selection,
} from '~/features/menu/catalogue/selection';

import { BOOK, makeDish, makeTerm, MENU, WORDS } from './examples';

const DISHES = listedDishes(MENU);

const PHOTO = { address: '/pizza.webp', alternativeText: '', id: 'photo' };

const LINKS = [
    { address: '/categorie/pizza/', text: 'Pizza' },
    {
        address: '/producten/?categorie=drinken,nagerechten',
        text: 'Drinken en toetjes',
    },
    {
        address: '/producten/?categorie=wraps-en-broodjes%2Cturkse-pizza-s',
        text: 'Wraps en Turkse pizza',
    },
    {
        address: '/producten/?categorie=kip-pizza-s,pizza',
        text: 'Nog eens pizza',
    },
    {
        address: '/producten/?categorie=drinken,nagerechten,wraps-en-broodjes',
        text: 'Van alles',
    },
    {
        address: '/producten/?categorie=weg,nagerechten',
        text: 'Half weg',
    },
];

const GROUPS = categoryGroups(MENU, DISHES, LINKS, BOOK, WORDS.t);

function select(change: Partial<Selection>): Selection {
    return { ...EVERYTHING, ...change };
}

function namesFor(change: Partial<Selection>): string[] {
    return filterDishes(DISHES, select(change), MENU.categories).map(
        ({ id }) => id,
    );
}

describe('filtering', () => {
    it('is "or" within a filter and "and" between filters', () => {
        expect(namesFor({ categories: ['pizza', 'drinken'] })).toEqual([
            'margherita',
            'ayran',
            'cola',
        ]);
        expect(
            namesFor({ categories: ['kip-pizza-s'], ingredients: ['kip'] }),
        ).toEqual(['pizza-kip']);
        expect(
            namesFor({ allergens: ['melk'], categories: ['pizza'] }),
        ).toEqual(['margherita']);
    });

    it('wants both labels together', () => {
        const { Spicy, Vegetarian } = DishLabel;
        expect(namesFor({ labels: [Spicy] })).toHaveLength(2);
        expect(namesFor({ labels: [Spicy, Vegetarian] })).toEqual([]);
    });

    it.each([
        [PlaceKind.Allergen, 'melk', ['margherita', 'pizza-kip', 'ayran']],
        [PlaceKind.Diet, 'vegetarisch', ['margherita']],
        [PlaceKind.Tag, 'pittig', ['pizza-kip', 'wrap-kip']],
    ])('keeps to the %s of its page', (kind, address, expected) => {
        expect(namesFor({ place: { address, kind } })).toEqual(expected);
    });
});

describe('the order', () => {
    it('puts the categories of the block first and hides nothing else', () => {
        const ids = listedDishes(MENU, ['drinken', 'turkse-pizza-s']).map(
            ({ id }) => id,
        );
        expect(ids).toEqual([
            'ayran',
            'cola',
            'lahmacun',
            'margherita',
            'pizza-kip',
            'wrap-kip',
            'baklava',
        ]);
    });

    it('follows the search', () => {
        expect(
            dishesInOrder(DISHES, ['cola', 'weg', 'ayran', 'cola']).map(
                ({ id }) => id,
            ),
        ).toEqual(['cola', 'ayran']);
    });

    it('shows 12 on a page and never an empty page', () => {
        const many = Array.from({ length: 25 }, (_, index) =>
            makeDish(String(index)),
        );
        expect(sliceOf(many, 3)).toMatchObject({ page: 3, pages: 3 });
        expect(sliceOf(many, 3).dishes).toHaveLength(1);
        expect(sliceOf(many, 9).page).toBe(3);
        expect(sliceOf([], 1)).toEqual({ dishes: [], page: 1, pages: 1 });
    });
});

it.each([
    [0, [], 'Geen gerechten'],
    [1, ['pizza'], '1 gerecht'],
    [12, ['drinken'], '12 dranken'],
    [1, ['drinken'], '1 drank'],
    [0, ['drinken'], 'Geen dranken'],
    [3, ['drinken', 'pizza'], '3 gerechten'],
])('counts %i in %o as "%s"', (count, chosen, expected) => {
    expect(
        dishCountText(
            count,
            chosen,
            MENU.categories,
            translatorIn('nl', 'common.count'),
        ),
    ).toBe(expected);
});

describe('the filters', () => {
    const optionsFor = (change: Partial<Selection>, menu: Menu = MENU) =>
        catalogueFilters(
            listedDishes(menu),
            select(change),
            menu.categories,
            BOOK,
            WORDS,
        ).map(({ label, options }) => [
            label,
            options.map(({ address }) => address),
        ]);

    it('offer only what still gives a dish', () => {
        expect(optionsFor({ categories: ['wraps-en-broodjes'] })).toEqual([
            ['Voorkeur', ['pittig']],
            [
                'Categorie',
                [
                    'pizza',
                    'kip-pizza-s',
                    'wraps-en-broodjes',
                    'turkse-pizza-s',
                    'drinken',
                    'nagerechten',
                ],
            ],
            ['Ingrediënten', ['kip']],
        ]);
    });

    it('keep a chosen one, and leave out the label of the page', () => {
        expect(
            optionsFor({ categories: ['drinken'], ingredients: ['kip'] }),
        ).toContainEqual(['Ingrediënten', ['kip']]);
        expect(
            optionsFor({
                place: { address: 'pittig', kind: PlaceKind.Tag },
            }).map(([label]) => label),
        ).not.toContain('Voorkeur');
    });

    it('fold all ingredients but the 16 most used and the chosen ones', () => {
        const terms = Array.from({ length: 20 }, (_, index) =>
            makeTerm(TermKind.Ingredient, `i${String(index).padStart(2, '0')}`),
        );
        const dishes: Dish[] = terms.map((_, index) =>
            makeDish(`d${index}`, { terms: terms.slice(0, index + 1) }),
        );
        const menu: Menu = { ...MENU, categories: [], dishes, terms };
        const [filter] = catalogueFilters(
            dishes,
            select({ ingredients: ['i19'] }),
            menu.categories,
            catalogueBook(menu, '/producten/', 'nl'),
            WORDS,
        );
        expect(
            filter?.options
                .filter(({ isFolded }) => isFolded)
                .map(({ address }) => address),
        ).toEqual(['i16', 'i17', 'i18']);
    });
});

describe('the categories', () => {
    it('are all pizzas together, then each filled one with its number', () => {
        expect(
            categoryRows(MENU, DISHES, WORDS.t).map(({ count, name }) => [
                name,
                count,
            ]),
        ).toEqual([
            ['Alles', 7],
            ['Pizza’s', 2],
            ['Wraps', 1],
            ["Turkse pizza's", 1],
            ['Drinken', 2],
            ['Nagerechten', 1],
        ]);
    });

    it('mark the pizzas for one kind of pizza', () => {
        const active = (change: Partial<Selection>) =>
            categoryRows(MENU, DISHES, WORDS.t)
                .filter((row) => isActiveRow(row, select(change)))
                .map(({ name }) => name);
        expect(active({})).toEqual(['Alles']);
        expect(active({ categories: ['kip-pizza-s'] })).toEqual(['Pizza’s']);
        expect(active({ categories: ['drinken'] })).toEqual(['Drinken']);
        expect(active({ categories: ['drinken', 'pizza'] })).toEqual([]);
        expect(
            active({ place: { address: 'melk', kind: PlaceKind.Allergen } }),
        ).toEqual([]);
    });
});

describe('the groups', () => {
    it('come from the pizzas and from links with several categories', () => {
        expect(
            GROUPS.map(({ categories, everything, title }) => [
                title,
                everything,
                categories.length,
            ]),
        ).toEqual([
            ['Pizza’s', 'Alle pizza’s', 2],
            ['Drinken en toetjes', 'Allebei', 2],
            ['Wraps en Turkse pizza', 'Allebei', 2],
            ['Van alles', 'Van alles', 3],
        ]);
    });

    it('give the title only when the whole group is chosen', () => {
        const whole = select({ categories: ['nagerechten', 'drinken'] });
        const one = select({ categories: ['drinken'] });
        expect(chosenGroup(whole, GROUPS)?.title).toBe('Drinken en toetjes');
        expect(chosenGroup(one, GROUPS)).toBeNull();
        expect(groupAround(one, GROUPS)?.title).toBe('Drinken en toetjes');
        expect(groupAround(select({}), GROUPS)).toBeNull();
    });

    describe('with one category that holds every pizza', () => {
        const [first] = MENU.categories;
        const every = {
            ...first,
            address: 'alle-pizza',
            id: 'every',
            kind: CategoryKind.Pizza,
            name: 'Pizza',
            photo: PHOTO,
        };
        const kinds = new Set(
            MENU.categories
                .filter(({ kind }) => kind === CategoryKind.Pizza)
                .map(({ id }) => id),
        );
        const menu = {
            ...MENU,
            categories: [...MENU.categories, every] as typeof MENU.categories,
        };
        const dishes = DISHES.map((dish) =>
            dish.categoryIds.some((id) => kinds.has(id))
                ? { ...dish, categoryIds: [...dish.categoryIds, every.id] }
                : dish,
        );
        const groups = categoryGroups(menu, dishes, [], BOOK, WORDS.t);

        it('open its page, and show it only once', () => {
            const [pizzas] = groups;
            expect(pizzas?.opens).toEqual(['alle-pizza']);
            expect(
                pizzas?.categories.map(({ address }) => address),
            ).not.toContain('alle-pizza');
            const own = select({ categories: ['alle-pizza'] });
            expect(groupAround(own, groups)).toBe(pizzas);
        });

        it('open it from the list too, with its own photo', () => {
            const row = categoryRows(menu, dishes, WORDS.t)[1];
            expect(row?.opens).toEqual(['alle-pizza']);
            expect(row?.photo).toBe(PHOTO);
            expect(row?.categories).toContain('kip-pizza-s');
        });
    });

    it('shorten the names of pizzas only', () => {
        const [pizzas, drinks] = GROUPS;
        expect(pizzas && shortKindName("Kip pizza's", pizzas)).toBe('Kip');
        expect(pizzas && shortKindName("Pizza's", pizzas)).toBe("Pizza's");
        expect(drinks && shortKindName('Drinken', drinks)).toBe('Drinken');
    });

    it('draw their dishes in the bag', () => {
        const drawn = (categories: string[]) =>
            bagDrawings(select({ categories }), GROUPS, MENU.categories);
        expect(drawn([])).toEqual(['dish-wrap', 'dish-pizza', 'burger']);
        expect(drawn(['pizza', 'kip-pizza-s'])).toEqual(['dish-pizza']);
        expect(drawn(['drinken'])).toEqual(['can', 'ayran']);
        expect(drawn(['drinken', 'nagerechten'])).toEqual([
            'can',
            'dish-baklava',
        ]);
        expect(drawn(['seizoen'])).toEqual(['dish-platter']);
    });

    it.each([
        [CategoryKind.Pizza, ['dish-pizza']],
        [CategoryKind.Calzone, ['calzone']],
        [CategoryKind.Kumpir, ['kumpir']],
        [CategoryKind.TurkishPizza, ['turkish-pizza']],
        [CategoryKind.Wraps, ['dish-wrap']],
        [CategoryKind.Kapsalon, ['kapsalon']],
        [CategoryKind.Platters, ['dish-platter']],
        [CategoryKind.Burgers, ['burger']],
        [CategoryKind.Salads, ['salad']],
        [CategoryKind.Drinks, ['can', 'ayran']],
        [CategoryKind.Desserts, ['dish-baklava']],
    ])('draw the bag of %s', (kind, drawings) => {
        const [example] = MENU.categories;
        expect(
            bagDrawings(
                select({ categories: ['soort'] }),
                [],
                example ? [{ ...example, address: 'soort', kind }] : [],
            ),
        ).toEqual(drawings);
    });
});

describe('the chosen filters', () => {
    const namesOf = (change: Partial<Selection>) =>
        chosenFilters(select(change), GROUPS, BOOK, WORDS.labels).map(
            ({ name }) => name,
        );

    it('leave out what the title or the row of categories says', () => {
        expect(namesOf({ categories: ['pizza'] })).toEqual([]);
        expect(namesOf({ categories: ['drinken', 'nagerechten'] })).toEqual([]);
        expect(
            namesOf({
                ingredients: ['kip'],
                place: { address: 'kip', kind: PlaceKind.Ingredient },
            }),
        ).toEqual([]);
    });

    it('name everything else and know the way without it', () => {
        const chosen = chosenFilters(
            select({
                allergens: ['gluten'],
                categories: ['pizza', 'drinken'],
                labels: [DishLabel.Spicy],
            }),
            GROUPS,
            BOOK,
            WORDS.labels,
        );
        expect(chosen.map(({ name }) => name)).toEqual([
            'Pittig',
            "Pizza's",
            'Drinken',
            'gluten',
        ]);
        expect(chosen[1]?.without.categories).toEqual(['drinken']);
    });
});
