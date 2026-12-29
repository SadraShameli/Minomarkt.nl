import { type Dish, ItemsNow } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    ChoiceKind,
    DishAvailability,
    DishLabel,
    DishUnit,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import {
    assembleCards,
    assembleCatalogue,
    assembleNow,
    assemblePackages,
    assembleSale,
} from '~/workflows/menu/read-catalogue';
import type {
    StoredCatalogue,
    StoredDish,
} from '~/workflows/menu/stored-catalogue';

import { makeDish } from './examples';

const NOW = new Date('2027-03-01T12:00:00.000Z');
const LONG_AGO = new Date('2026-06-01T12:00:00.000Z');
const LAST_WEEK = new Date('2027-02-22T12:00:00.000Z');

const ROW = { created_at: LONG_AGO, deleted_at: null, updated_at: LONG_AGO };

function makeProduct(id: string, values: Partial<StoredDish> = {}): StoredDish {
    return {
        id,
        title: id,
        updated_at: LONG_AGO,
        subtitle: null,
        description: null,
        handle: id,
        weight: null,
        metadata: null,
        type: null,
        images: [],
        categories: [],
        tags: [],
        description_is_ingredients: false,
        dish_terms: [],
        text_is_ingredients: false,
        variants: [{ id: `${id}-variant`, sku: null }],
        ...values,
    };
}

function makeDetails(
    dishId: string,
    values: Partial<StoredCatalogue['details'][number]> = {},
): StoredCatalogue['details'][number] {
    return {
        ...ROW,
        id: `${dishId}-details`,
        product_id: dishId,
        available: true,
        position: 0,
        packaged: null,
        usage_text: null,
        deposit_cents: 0,
        preorder_day: null,
        order_until: null,
        unit: DishUnit.Piece,
        low_stock_at: null,
        raw_low_stock_at: null,
        one_per_order: false,
        mail_note: null,
        hidden: false,
        related_title: null,
        related_text: null,
        related_address: null,
        related_button: null,
        related_new_tab: false,
        extras: [],
        off_until: null,
        off_by: null,
        publish_at: null,
        search_title: null,
        search_description: null,
        sales_rank: null,
        raw_sales_rank: null,
        ...values,
    };
}

function priceOf(priceCents: number, productId = 'any') {
    return { offers: [], priceCents, productId };
}

const NOTHING: StoredCatalogue = {
    categories: [],
    choices: [],
    choiceTermIds: new Map(),
    details: [],
    dishChoices: [],
    dishes: [],
    dishGroups: [],
    groups: [],
    packageDetails: [],
    packageItems: [],
    packages: [],
    priceRows: new Map(),
    prices: new Map(),
    ratings: new Map(),
    stock: new Map(),
    terms: [],
    titleLanguages: new Map(),
    vatClasses: new Map(),
    versionMoments: new Map(),
};

const ONE_DISH: StoredCatalogue = {
    ...NOTHING,
    dishes: [makeProduct('pizza')],
    prices: new Map([['pizza-variant', priceOf(1000)]]),
};

function readOne(stored: Partial<StoredCatalogue>): Dish | undefined {
    return assembleCatalogue({ ...ONE_DISH, ...stored }, NOW).dishes[0];
}

describe('a dish', () => {
    it('is sold out at zero and says how many are left', () => {
        const stock = (left: number) =>
            readOne({ stock: new Map([['pizza-variant', left]]) });
        expect(stock(0)?.availability).toBe(DishAvailability.SoldOut);
        expect(stock(3)).toMatchObject({
            availability: DishAvailability.Available,
            stock: 3,
        });
    });

    it.each([
        [new Date(NOW.getTime() + 1), DishAvailability.SoldOut],
        [NOW, DishAvailability.Available],
    ])('is on again by itself: off until %o', (off_until, expected) => {
        const details = [makeDetails('pizza', { available: false, off_until })];
        expect(readOne({ details })?.availability).toBe(expected);
    });

    it('is off with the switch, whatever its stock', () => {
        const details = [makeDetails('pizza', { available: false })];
        const stock = new Map([['pizza-variant', 9]]);
        expect(readOne({ details, stock })?.availability).toBe(
            DishAvailability.SoldOut,
        );
    });

    it('says so when it has no price', () => {
        const dish = readOne({ prices: new Map() });
        expect(dish?.availability).toBe(DishAvailability.NoPrice);
        expect(dish?.priceCents).toBeNull();
    });

    it('has a button of its own only with a text and a link', () => {
        const button = {
            related_address: '/menu/',
            related_button: 'Bekijk het menu',
            related_new_tab: true,
        };
        const read = (values: Parameters<typeof makeDetails>[1]) =>
            readOne({ details: [makeDetails('pizza', values)] })?.relatedButton;
        expect(read(button)).toEqual({
            address: '/menu/',
            opensNewTab: true,
            text: 'Bekijk het menu',
        });
        expect(read({ ...button, related_address: null })).toBeNull();
        expect(read({ ...button, related_button: null })).toBeNull();
    });

    it('keeps the normal price next to the offer', () => {
        const row = {
            ...ROW,
            id: 'row',
            offer_cents: null,
            price_cents: 1000,
            valid_from: LONG_AGO,
            valid_to: null,
        };
        const offer = {
            ...row,
            created_at: LAST_WEEK,
            offer_cents: 800,
            valid_from: LAST_WEEK,
        };
        const dish = readOne({
            priceRows: new Map([['pizza-variant', [row, offer]]]),
            prices: new Map([
                [
                    'pizza-variant',
                    {
                        ...priceOf(1000),
                        offers: [
                            { from: LAST_WEEK, offerCents: 800, to: null },
                        ],
                    },
                ],
            ]),
        });
        expect(dish).toMatchObject({
            offer: { endsAt: null, priceCents: 800, wasCents: 1000 },
            priceCents: 1000,
        });
    });

    it('gets its labels from diet and tag', () => {
        const dish = readOne({
            dishes: [
                makeProduct('pizza', {
                    dish_terms: [{ id: 'diet' }],
                    tags: [{ address: 'pittig', id: 'tag', value: 'Scharf' }],
                }),
            ],
            terms: [
                {
                    ...ROW,
                    id: 'diet',
                    kind: TermKind.Diet,
                    name: 'Vegetarisch',
                    address: 'vegetarisch',
                    description: null,
                    position: 0,
                },
            ],
        });
        expect(dish?.labels).toEqual([DishLabel.Vegetarian, DishLabel.Spicy]);
    });
});

describe('the order of dishes', () => {
    it('is their position and then their number at Google', () => {
        const numbered = (id: string, number: string) =>
            makeProduct(id, { metadata: { google_id: number } });
        const { dishes } = assembleCatalogue(
            {
                ...NOTHING,
                details: [makeDetails('last', { position: 5 })],
                dishes: [
                    numbered('last', '1'),
                    numbered('third', '1010'),
                    makeProduct('prod_new'),
                    numbered('second', '95'),
                ],
            },
            NOW,
        );
        expect(dishes.map(({ id }) => id)).toEqual([
            'second',
            'third',
            'prod_new',
            'last',
        ]);
    });
});

describe('the choices of a dish', () => {
    const group: StoredCatalogue['groups'][number] = {
        ...ROW,
        id: 'sauce',
        title: 'Saus',
        staff_name: 'Saus bij pizza',
        help_text: null,
        kind: ChoiceKind.Single,
        required: true,
        minimum: 0,
        maximum: 0,
        shown_when_group_id: null,
        shown_when_choice_ids: [],
        position: 0,
        choices: [],
        dishes: [],
        is_size: false,
    };
    const choice: StoredCatalogue['choices'][number] = {
        ...ROW,
        id: 'garlic',
        group,
        group_id: 'sauce',
        label: 'Knoflook',
        short_text: null,
        variant_id: 'garlic-variant',
        preselected: false,
        available: true,
        off_until: null,
        off_by: null,
        position: 0,
        dishes: [],
    };
    const own: StoredCatalogue['dishChoices'][number] = {
        ...ROW,
        id: 'own',
        product_id: 'pizza',
        choice,
        choice_id: 'garlic',
        available: null,
        price_cents: null,
        raw_price_cents: null,
        label: null,
        variant_id: null,
        off_until: null,
        off_by: null,
    };

    function readChoice(
        change: Partial<typeof own> | object = {},
        stock: [string, number][] = [],
        groupChange: Partial<typeof group> = {},
    ) {
        const dish = readOne({
            choices: [choice],
            dishChoices: [{ ...own, ...change }],
            dishGroups: [
                {
                    ...ROW,
                    id: 'pizza-sauce',
                    group,
                    group_id: 'sauce',
                    position: 0,
                    product_id: 'pizza',
                },
            ],
            groups: [{ ...group, ...groupChange }],
            prices: new Map([
                ['pizza-variant', priceOf(1000)],
                ['garlic-variant', priceOf(75)],
            ]),
            stock: new Map(stock),
        });
        return { choice: dish?.choiceGroups[0]?.choices[0], dish };
    }

    it('follow the group when nothing differs', () => {
        expect(readChoice().choice).toMatchObject({
            available: true,
            label: 'Knoflook',
            priceCents: 75,
            startAnswer: true,
        });
    });

    it('say that the group holds the sizes, whatever its title is now', () => {
        const { dish } = readChoice({}, [], { is_size: true, title: 'Boyut' });
        expect(dish?.choiceGroups[0]).toMatchObject({
            isSize: true,
            title: 'Boyut',
        });
        expect(readChoice().dish?.choiceGroups[0]?.isSize).toBe(false);
    });

    it('tell the dish what its cheapest required answer costs', () => {
        expect(readChoice().dish?.requiredCents).toBe(75);
        const isFree = { required: false };
        expect(readChoice({}, [], isFree).dish?.requiredCents).toBe(0);
    });

    it('take the price and label of the dish, also a price of zero', () => {
        const change = { label: 'Extra knoflook', price_cents: 0 };
        expect(readChoice(change).choice).toMatchObject({
            label: 'Extra knoflook',
            priceCents: 0,
        });
    });

    it.each([
        ['switched off at the dish', { available: false }, []],
        [
            'out of its own stock',
            { variant_id: 'own-variant' },
            [
                ['garlic-variant', 5],
                ['own-variant', 0],
            ],
        ],
        ['out of stock everywhere', {}, [['garlic-variant', 0]]],
    ] satisfies [string, object, [string, number][]][])(
        'switch the dish off when the only answer is %s',
        (_, change, stock) => {
            const { choice: answer, dish } = readChoice(change, stock);
            expect(answer?.available).toBe(false);
            expect(dish?.availability).toBe(DishAvailability.SoldOut);
        },
    );
});

describe('a package', () => {
    const STORED: StoredCatalogue = {
        ...ONE_DISH,
        packageDetails: [
            {
                ...ROW,
                id: 'details',
                product_id: 'pack',
                subtitle: null,
                square_photo: null,
                price_rule: PriceRule.Percent,
                value: 1250,
                position: 0,
                publish_at: null,
                search_title: null,
                search_description: null,
                sales_rank: null,
                raw_sales_rank: null,
            },
        ],
        packageItems: ['one', 'two'].map((id, position) => ({
            ...ROW,
            amount: 2,
            id,
            package_id: 'pack',
            position,
            product_id: 'pizza',
        })),
        packages: [makeProduct('pack')],
    };

    function readPackage(stored: Partial<StoredCatalogue> = {}) {
        return assembleCatalogue({ ...STORED, ...stored }, NOW).packages[0];
    }

    it('has the price of its rule', () => {
        expect(readPackage()).toMatchObject({
            available: true,
            dishesCents: 4000,
            priceCents: 3500,
            requiredCents: 0,
            savingCents: 500,
        });
    });

    it('counts the required choices of every piece apart', () => {
        const dishes = [makeDish('pizza', { requiredCents: 100 })];
        expect(assemblePackages(dishes, STORED)[0]).toMatchObject({
            dishesCents: 4000,
            priceCents: 3500,
            requiredCents: 400,
            savingCents: 500,
        });
    });

    it.each([
        ['is off', { details: [makeDetails('pizza', { available: false })] }],
        ['has too few left', { stock: new Map([['pizza-variant', 3]]) }],
    ])('names the dish that %s', (_, stored) => {
        expect(readPackage(stored)).toMatchObject({
            available: false,
            unavailableDishIds: ['pizza'],
        });
    });

    it('has no price when a dish is no longer on the site', () => {
        expect(readPackage({ dishes: [] })).toMatchObject({
            available: false,
            priceCents: null,
        });
    });
});

describe('a category', () => {
    it('knows the category it stands in', () => {
        const oven = {
            description: null,
            handle: 'oven',
            id: 'oven',
            metadata: null,
            name: 'Oven',
            parent_category_id: null,
            rank: 0,
            updated_at: LONG_AGO,
        };
        const pizza = {
            ...oven,
            id: 'pizza',
            parent_category_id: 'oven',
        };
        const { categories } = assembleCatalogue(
            { ...ONE_DISH, categories: [oven, pizza] },
            NOW,
        );
        expect(categories.map(({ parentId }) => parentId)).toEqual([
            null,
            'oven',
        ]);
    });

    it.each([
        ['of this name', 'Pizza’s', 'Pizza'],
        ['of an earlier name', 'Rond', 'Pizza’s'],
    ])('shows a short name %s', (_, home_name_of, shortName) => {
        const { categories } = assembleCatalogue(
            {
                ...ONE_DISH,
                categories: [
                    {
                        description: null,
                        handle: 'pizzas',
                        id: 'pizzas',
                        metadata: { home_name: 'Pizza', home_name_of },
                        name: 'Pizza’s',
                        parent_category_id: null,
                        rank: 0,
                        updated_at: LONG_AGO,
                    },
                ],
            },
            NOW,
        );
        expect(categories[0]?.shortName).toBe(shortName);
    });
});

describe('the last change', () => {
    const YESTERDAY = new Date('2027-02-28T12:00:00.000Z');

    it('is that of the product when nothing else changed', () => {
        expect(readOne({})?.updatedAt).toBe(LONG_AGO.toISOString());
    });

    it('is that of the last version of a dish and of a package', () => {
        const versionMoments = new Map([
            ['box', YESTERDAY],
            ['pizza', YESTERDAY],
        ]);
        const { dishes, packages } = assembleCatalogue(
            { ...ONE_DISH, packages: [makeProduct('box')], versionMoments },
            NOW,
        );
        expect(
            [...dishes, ...packages].map(({ updatedAt }) => updatedAt),
        ).toEqual([YESTERDAY.toISOString(), YESTERDAY.toISOString()]);
    });

    it('leaves out the sales rank', () => {
        const dish = readOne({
            details: [
                { ...makeDetails('pizza'), sales_rank: 1, updated_at: NOW },
            ],
        });
        expect(dish?.updatedAt).toBe(LONG_AGO.toISOString());
    });

    it('counts for the category of the dish', () => {
        const category = {
            description: null,
            handle: 'pizzas',
            id: 'pizzas',
            metadata: null,
            name: 'Pizza’s',
            parent_category_id: null,
            rank: 0,
            updated_at: LONG_AGO,
        };
        const { categories } = assembleCatalogue(
            {
                ...ONE_DISH,
                categories: [category, { ...category, id: 'empty' }],
                dishes: [
                    makeProduct('pizza', {
                        categories: [{ id: 'pizzas' }],
                        updated_at: YESTERDAY,
                    }),
                ],
            },
            NOW,
        );
        expect(categories.map(({ updatedAt }) => updatedAt)).toEqual([
            YESTERDAY.toISOString(),
            LONG_AGO.toISOString(),
        ]);
    });
});

describe('the categories of a dish', () => {
    it('start with its own kind, before a collection that stands higher', () => {
        const collection = {
            description: '',
            handle: 'doner',
            id: 'collection',
            metadata: null,
            name: 'Döner',
            parent_category_id: null,
            rank: 0,
            updated_at: LONG_AGO,
        };
        const kapsalon = {
            ...collection,
            id: 'kapsalon',
            metadata: { kind: CategoryKind.Kapsalon },
            rank: 1,
        };
        const { categories, dishes } = assembleCatalogue(
            {
                ...ONE_DISH,
                categories: [collection, kapsalon],
                dishes: [
                    makeProduct('dish', {
                        categories: [{ id: 'collection' }, { id: 'kapsalon' }],
                    }),
                ],
            },
            NOW,
        );
        expect(dishes[0]?.categoryIds).toEqual(['kapsalon', 'collection']);
        expect(categories.map(({ id }) => id)).toEqual([
            'collection',
            'kapsalon',
        ]);
    });
});

describe('the languages of a name', () => {
    it('stand at the dish, its tags, the package and the category', () => {
        const { categories, dishes, packages } = assembleCatalogue(
            {
                ...ONE_DISH,
                categories: [
                    {
                        description: null,
                        handle: 'pizzas',
                        id: 'pizzas',
                        metadata: null,
                        name: 'Pizza’s',
                        parent_category_id: null,
                        rank: 0,
                        updated_at: LONG_AGO,
                    },
                ],
                dishes: [
                    makeProduct('pizza', {
                        tags: [
                            { address: 'pittig', id: 'hot', value: 'Pittig' },
                            { address: 'nieuw', id: 'new', value: 'Nieuw' },
                        ],
                    }),
                ],
                packages: [makeProduct('box')],
                titleLanguages: new Map([
                    ['hot', [Locale.Arabic]],
                    ['pizza', [Locale.English, Locale.Polish]],
                    ['pizzas', [Locale.Turkish]],
                ]),
            },
            NOW,
        );
        expect(dishes[0]?.titleLanguages).toEqual(['en', 'pl']);
        expect(
            dishes[0]?.tags.map(({ titleLanguages }) => titleLanguages),
        ).toEqual([['ar'], []]);
        expect(packages[0]?.titleLanguages).toEqual([]);
        expect(categories[0]?.titleLanguages).toEqual(['tr']);
    });
});

describe('the menu of a cart', () => {
    it('has the same dish and package as the whole menu', () => {
        const stored: StoredCatalogue = {
            ...ONE_DISH,
            packageItems: [
                {
                    amount: 2,
                    id: 'item_1',
                    package_id: 'box',
                    position: 0,
                    product_id: 'pizza',
                    updated_at: NOW,
                },
            ] as unknown as StoredCatalogue['packageItems'],
            packages: [makeProduct('box')],
            ratings: new Map([['pizza', { average: 4, count: 3 }]]),
            vatClasses: new Map([['pizza', 'low']]),
        };
        const menu = assembleCatalogue(stored, NOW);
        const dishes = assembleSale(stored, NOW);
        const [dish] = menu.dishes;
        const [offered] = menu.packages;
        expect({
            ...assembleCards(dishes, stored)[0],
            titleLanguages: dish?.titleLanguages,
            updatedAt: dish?.updatedAt,
            vatClass: dish?.vatClass,
        }).toEqual(dish);
        expect({
            ...assemblePackages(dishes, stored)[0],
            titleLanguages: offered?.titleLanguages,
            updatedAt: offered?.updatedAt,
        }).toEqual(offered);
        expect(ItemsNow.parse(assembleNow(stored, NOW))).toEqual(
            ItemsNow.parse(menu),
        );
    });
});

describe('the text of a dish', () => {
    const terms: StoredCatalogue['terms'] = [
        {
            ...ROW,
            id: 'onion',
            kind: TermKind.Ingredient,
            name: 'Zwiebel',
            address: 'ui',
            description: null,
            position: 0,
        },
    ];

    function readText(values: Partial<StoredDish>) {
        const { dishes } = assembleCatalogue(
            {
                ...ONE_DISH,
                dishes: [
                    makeProduct('pizza', {
                        dish_terms: [{ id: 'onion' }],
                        ...values,
                    }),
                ],
                terms,
            },
            NOW,
        );
        return dishes[0];
    }

    it('names the ingredients only when the Dutch text does', () => {
        expect(readText({ text_is_ingredients: true })).toMatchObject({
            text: 'Zwiebel',
            textIsIngredients: true,
        });
        expect(readText({})?.text).toBe('');
    });

    it('is the short text without spaces around it', () => {
        expect(readText({ subtitle: ' Mit Soße. ' })?.text).toBe('Mit Soße.');
    });

    it('says that the description is the list of ingredients', () => {
        expect(
            readText({ description_is_ingredients: true })
                ?.descriptionIsIngredients,
        ).toBe(true);
    });
});
