import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import type { Choice, ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import {
    CategoryPlace,
    ChoiceKind,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import {
    cardCategories,
    type CardCategory,
    cardPanels,
    CategoryLayout,
    type ChosenCategory,
    type MenuCardSettings,
} from '~/features/menu/card/card-data';

import {
    CHEESE,
    GLUTEN,
    makeCategory,
    makeDish,
    MENU,
    MILK,
} from '../catalogue/examples';

const AUTOMATIC: MenuCardSettings = {
    categories: null,
    showsAllergens: true,
    showsIngredients: true,
};

function makeChoice(
    id: string,
    priceCents = 0,
    values: Partial<Choice> = {},
): Choice {
    return {
        allergens: [],
        available: true,
        id,
        ingredientId: null,
        label: id,
        position: 0,
        priceCents,
        startAnswer: false,
        stock: null,
        text: '',
        ...values,
    };
}

function makeGroup(
    id: string,
    title: string,
    choices: Choice[],
    required = true,
): ChoiceGroup {
    return {
        choices,
        helpText: '',
        id,
        isSize: title === 'Formaat',
        kind: ChoiceKind.Single,
        maximum: 0,
        minimum: 0,
        position: 0,
        required,
        shownWhen: null,
        title,
    };
}

const SIZE = makeGroup('size', 'Formaat', [
    makeChoice('Klein'),
    makeChoice('Groot', 300),
    makeChoice('Reus', 900, { available: false }),
]);
const SAUCE = makeGroup('sauce', 'Saus', [
    makeChoice('Knoflook'),
    makeChoice('Truffel', 50),
]);

function menuWith(...dishes: Dish[]): Menu {
    return {
        ...MENU,
        categories: [
            {
                ...makeCategory('pizza', "Pizza's", null),
                text: 'Uit de oven. Met verse groente! Elke dag.',
            },
        ],
        dishes,
    };
}

function pizza(id: string, values: Partial<Dish> = {}): Dish {
    return makeDish(id, { categoryIds: ['pizza'], ...values });
}

function choose(change: Partial<ChosenCategory>): MenuCardSettings {
    return {
        ...AUTOMATIC,
        categories: [
            {
                categoryId: 'pizza',
                columnGroupId: null,
                dishIds: [],
                extraGroupIds: [],
                ...change,
            },
        ],
    };
}

function only(menu: Menu, settings = AUTOMATIC): CardCategory {
    const [category] = cardCategories(menu, settings, 'nl');
    if (category === undefined) {
        throw new Error('The card has no category.');
    }
    return category;
}

describe('the categories', () => {
    it('are all with a dish, in their own order', () => {
        expect(
            cardCategories(MENU, AUTOMATIC, 'nl').map(({ anchor, dishes }) => [
                anchor,
                dishes.length,
            ]),
        ).toEqual([
            ['menu-pizza', 1],
            ['menu-kip-pizza-s', 1],
            ['menu-wraps-en-broodjes', 1],
            ['menu-turkse-pizza-s', 1],
            ['menu-drinken', 2],
            ['menu-nagerechten', 1],
        ]);
    });

    it('leave out what is hidden for the menu card', () => {
        const menu: Menu = {
            ...MENU,
            categories: MENU.categories.map((category) => ({
                ...category,
                hiddenPlaces: [
                    category.id === 'drinken'
                        ? CategoryPlace.Menu
                        : CategoryPlace.Home,
                ],
            })),
        };
        expect(
            cardCategories(menu, AUTOMATIC, 'nl').map(({ address }) => address),
        ).not.toContain('drinken');
    });

    it('show only the chosen dishes, and the other categories too', () => {
        const settings: MenuCardSettings = {
            ...AUTOMATIC,
            categories: [
                {
                    categoryId: 'drinken',
                    columnGroupId: null,
                    dishIds: ['cola'],
                    extraGroupIds: [],
                },
            ],
        };
        const categories = cardCategories(MENU, settings, 'nl');
        expect(categories).toHaveLength(6);
        expect(
            categories
                .find(({ address }) => address === 'drinken')
                ?.dishes.map(({ id }) => id),
        ).toEqual(['cola']);
    });

    it('stand in the chosen order, with their dishes, before the others', () => {
        const row = {
            columnGroupId: null,
            dishIds: [],
            extraGroupIds: [],
        };
        const automatic = cardCategories(MENU, AUTOMATIC, 'nl');
        const drinks = automatic.find(({ address }) => address === 'drinken');
        const turned = (drinks?.dishes ?? []).map(({ id }) => id).toReversed();
        const settings: MenuCardSettings = {
            ...AUTOMATIC,
            categories: [
                { ...row, categoryId: 'nagerechten' },
                { ...row, categoryId: 'weg' },
                { ...row, categoryId: 'drinken', dishIds: turned },
            ],
        };
        const categories = cardCategories(MENU, settings, 'nl');
        expect(categories.map(({ address }) => address)).toEqual([
            'nagerechten',
            'drinken',
            ...automatic
                .map(({ address }) => address)
                .filter(
                    (address) => !['drinken', 'nagerechten'].includes(address),
                ),
        ]);
        expect(categories[1]?.dishes.map(({ id }) => id)).toEqual(turned);
    });

    it('find the sizes in every language by what they are', () => {
        const translated = { ...SIZE, title: 'الحجم' };
        const card = only(menuWith(pizza('a', { choiceGroups: [translated] })));
        expect(card.dishes[0]?.sizes).toHaveLength(2);
        const other = { ...SIZE, isSize: false };
        const plain = only(menuWith(pizza('a', { choiceGroups: [other] })));
        expect(plain.dishes[0]?.sizes).toEqual([]);
    });

    it('split their text after the first sentence', () => {
        expect(only(menuWith(pizza('a')))).toMatchObject({
            details: 'Met verse groente! Elke dag.',
            summary: 'Uit de oven.',
        });
    });

    it('leave out a dish that can only be ordered ahead', () => {
        const ahead = pizza('ahead', {
            preorder: {
                day: '2027-01-09',
                orderUntil: '2027-01-08T12:00:00.000Z',
            },
        });
        expect(cardCategories(menuWith(ahead), AUTOMATIC, 'nl')).toEqual([]);
    });
});

describe('the prices', () => {
    it('stand per size, on the offer when there is one', () => {
        const menu = menuWith(
            pizza('a', {
                choiceGroups: [SIZE],
                offer: { endsAt: null, priceCents: 800, wasCents: 1000 },
            }),
        );
        expect(only(menu).dishes[0]?.sizes).toEqual([
            { choiceId: 'Klein', label: 'Klein', priceCents: 800 },
            { choiceId: 'Groot', label: 'Groot', priceCents: 1100 },
        ]);
    });

    it('follow the chosen column, also in a group of the same name', () => {
        const other = makeGroup('sauce-2', 'Saus', [makeChoice('Pesto', 75)]);
        const menu = menuWith(
            pizza('a', { choiceGroups: [SAUCE] }),
            pizza('b', { choiceGroups: [other] }),
            pizza('c', { choiceGroups: [SIZE] }),
        );
        const { dishes } = only(menu, choose({ columnGroupId: 'sauce' }));
        expect(
            dishes.map(({ sizes }) => sizes.map(({ label }) => label)),
        ).toEqual([['Knoflook', 'Truffel'], ['Pesto'], []]);
    });

    it.each([
        [DishAvailability.SoldOut, false, false],
        [DishAvailability.NoPrice, true, false],
        [DishAvailability.Available, true, true],
    ])('know what %s means', (availability, isInStock, isOrderable) => {
        const menu = menuWith(pizza('a', { availability }));
        expect(only(menu).dishes[0]).toMatchObject({
            isInStock,
            isOrderable,
        });
    });
});

describe('the extras', () => {
    it('stand once at the category when every dish has them', () => {
        const menu = menuWith(
            pizza('a', { choiceGroups: [SAUCE] }),
            pizza('b', { choiceGroups: [SAUCE] }),
        );
        const category = only(menu, choose({ extraGroupIds: ['sauce'] }));
        expect(category.facts).toEqual([
            {
                isPaid: true,
                options: [
                    { name: 'Knoflook', priceCents: 0 },
                    { name: 'Truffel', priceCents: 50 },
                ],
                title: 'Saus',
            },
        ]);
        expect(category.dishes[0]?.extras).toEqual([]);
    });

    it('stand at the dish when only some have them', () => {
        const menu = menuWith(
            pizza('a', { choiceGroups: [SAUCE] }),
            pizza('b'),
        );
        const { dishes, facts } = only(
            menu,
            choose({ extraGroupIds: ['sauce'] }),
        );
        expect(facts[0]?.isPaid).toBe(false);
        expect(dishes.map(({ extras }) => extras)).toEqual([
            [{ name: 'Truffel', priceCents: 50 }],
            [],
        ]);
    });
});

describe('what the settings show', () => {
    const dish = pizza('a', {
        terms: [CHEESE, GLUTEN, MILK],
        text: 'kaas',
        textIsIngredients: true,
    });

    it('says the known allergens, and nothing without them', () => {
        expect(only(menuWith(dish)).dishes[0]?.allergens).toBe('gluten, melk');
        expect(only(menuWith(pizza('b'))).dishes[0]?.allergens).toBeNull();
        expect(
            only(menuWith(dish), { ...AUTOMATIC, showsAllergens: false })
                .dishes[0]?.allergens,
        ).toBeNull();
    });

    it('leaves out ingredients but never a written text', () => {
        const settings = { ...AUTOMATIC, showsIngredients: false };
        const written = {
            ...dish,
            id: 'b',
            text: 'Met veel kaas',
            textIsIngredients: false,
        };
        expect(
            only(menuWith(dish, written), settings).dishes.map(
                ({ text }) => text,
            ),
        ).toEqual(['', 'Met veel kaas']);
    });
});

describe('the layout', () => {
    it.each<[string, Dish[], CategoryLayout]>([
        [
            'columns for equal sizes',
            [
                pizza('a', { choiceGroups: [SIZE] }),
                pizza('b', { choiceGroups: [SIZE] }),
            ],
            CategoryLayout.SizeColumns,
        ],
        [
            'one column for sizes of some dishes',
            [pizza('a', { choiceGroups: [SIZE] }), pizza('b')],
            CategoryLayout.OneColumn,
        ],
        [
            'two columns for more than 8 dishes',
            Array.from({ length: 9 }, (_, index) => pizza(String(index))),
            CategoryLayout.TwoColumns,
        ],
    ])('has %s', (_, dishes, layout) => {
        expect(only(menuWith(...dishes)).layout).toBe(layout);
    });

    it('keeps the rhythm of the panels and never ends in terra', () => {
        const tonesFor = (count: number) => {
            const category = only(menuWith(pizza('a')));
            return cardPanels(
                Array.from({ length: count }, () => category),
            ).map(({ categories, tone }) => [tone, categories.length]);
        };
        expect(tonesFor(8)).toEqual([
            ['sand', 1],
            ['white', 2],
            ['dark', 4],
            ['light', 1],
        ]);
        expect(tonesFor(10).at(-1)).toEqual(['white', 1]);
        expect(tonesFor(12).slice(-2)).toEqual([
            ['terra', 2],
            ['sand', 1],
        ]);
        expect(tonesFor(0)).toEqual([]);
    });
});
