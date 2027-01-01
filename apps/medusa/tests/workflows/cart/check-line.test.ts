import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import type { HandledAction, RemovedLine } from '@minomarkt/shared/shapes/cart';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type {
    Choice,
    ChoiceGroup,
    Term,
} from '@minomarkt/shared/shapes/choices';
import { describe, expect, it } from 'vitest';

import { readProblem } from '~/lib/problem';
import {
    addingLines,
    nextPosition,
    refillKey,
    rememberAction,
} from '~/workflows/cart/change-cart';
import { requireLooseLine } from '~/workflows/cart/change-line';
import {
    answersFrom,
    checkLines,
    isSameDish,
    type LineChange,
    type SaleNow,
    type WantedLine,
} from '~/workflows/cart/check-line';
import { type CartRow, NEW_NOTES } from '~/workflows/cart/read-cart';
import {
    notesAfterRestoring,
    rememberRemoved,
} from '~/workflows/cart/remove-line';

import { cartWith, rowOf } from './shop-cart';

const NOW = new Date('2027-01-09T12:00:00.000Z');

const milk: Term = {
    id: 'milk',
    kind: 'allergen',
    name: 'Melk',
    address: 'melk',
    text: '',
    position: 0,
};

function choice(id: string, changes: Partial<Choice> = {}): Choice {
    return {
        id,
        label: id,
        text: '',
        priceCents: 75,
        startAnswer: false,
        available: true,
        stock: null,
        allergens: [],
        ingredientId: null,
        position: 0,
        ...changes,
    };
}

const sauce: ChoiceGroup = {
    id: 'sauce',
    title: 'Sauce',
    helpText: '',
    kind: 'single',
    required: true,
    minimum: 0,
    maximum: 0,
    shownWhen: null,
    isSize: false,
    choices: [
        choice('truffle'),
        choice('garlic', { priceCents: 0 }),
        choice('off', { available: false }),
        choice('cheese', { allergens: [milk] }),
    ],
    position: 0,
};

function dish(id: string, changes: Partial<Dish> = {}): Dish {
    return {
        id,
        googleId: id,
        address: id,
        name: id,
        text: '',
        photo: null,
        categoryIds: [],
        priceCents: 550,
        priceFrom: false,
        requiredCents: 0,
        offer: null,
        unit: 'piece',
        depositCents: 0,
        labels: [],
        terms: [],
        availability: 'available',
        preorder: null,
        hasChoices: false,
        onePerOrder: false,
        hiddenFromList: false,
        rating: null,
        position: 0,
        description: '',
        textIsIngredients: false,
        descriptionIsIngredients: false,
        usage: '',
        photos: [],
        tags: [],
        choiceGroups: [],
        productNumber: null,
        weightGrams: null,
        stock: null,
        packaged: null,
        vatClass: 'low',
        relatedTitle: '',
        relatedText: '',
        relatedButton: null,
        extraDishIds: [],
        salesRank: null,
        searchTitle: '',
        searchDescription: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
        ...changes,
    };
}

function preorder(day: string) {
    return {
        availability: 'preorder_open',
        preorder: { day, orderUntil: `${day}T10:00:00.000Z` },
    } as const;
}

function saleOf(
    dishes: readonly Dish[],
    stock: Record<string, number> = {},
): SaleNow {
    return {
        dishes: new Map(
            dishes.map((one) => [
                one.id,
                {
                    choiceVariantIds: new Map([['truffle', 'variant_truffle']]),
                    dish: one,
                    variantId: `variant_${one.id}`,
                },
            ]),
        ),
        stock: new Map(Object.entries(stock)),
    };
}

const grill = dish('grill', { choiceGroups: [sauce], priceCents: 1245 });
const soup = dish('soup');

function want(
    dishId: string,
    pieces = 1,
    choiceIds: readonly string[] = [],
): WantedLine {
    return {
        choices:
            choiceIds.length > 0
                ? [{ choiceIds: [...choiceIds], groupId: 'sauce' }]
                : [],
        dishId,
        package: null,
        pieces,
    };
}

function check(
    wanted: readonly WantedLine[],
    changes: Partial<LineChange> = {},
    lines: readonly CartRow[] = [],
) {
    return checkLines({
        allergenIdsToAvoid: [],
        cart: { lines },
        leavingIds: [],
        limits: OrderingSettings.parse({}),
        sale: saleOf([grill, soup]),
        wanted,
        ...changes,
    });
}

const truffle = {
    choiceId: 'truffle',
    groupId: 'sauce',
    groupTitle: 'Sauce',
    label: 'truffle',
    priceCents: 75,
};

describe('a dish for the cart', () => {
    it('gets its choices and the price of now', () => {
        expect(check([want('grill', 2, ['truffle'])])).toEqual({
            lines: [
                {
                    choices: [truffle],
                    dishId: 'grill',
                    package: null,
                    pieceCents: 1320,
                    pieces: 2,
                    variantId: 'variant_grill',
                },
            ],
        });
    });

    it('costs what the offer says', () => {
        const offer = { endsAt: null, priceCents: 450, wasCents: 550 };
        expect(
            check([want('soup')], { sale: saleOf([dish('soup', { offer })]) }),
        ).toMatchObject({ lines: [{ pieceCents: 450 }] });
    });

    it.each([
        ['unknown', {}, 'dish_gone'],
        ['soup', { availability: 'sold_out' }, 'dish_off'],
        ['soup', { availability: 'no_price', priceCents: null }, 'dish_off'],
        ['soup', { availability: 'sold_out', stock: 0 }, 'not_enough_stock'],
        [
            'soup',
            { ...preorder('2027-01-01'), availability: 'preorder_closed' },
            'preorder_too_late',
        ],
    ] as const)('%s with %j is refused', (dishId, changes, code) => {
        const sale = saleOf([dish('soup', changes)]);
        expect(check([want(dishId)], { sale })).toMatchObject({
            problem: { code },
        });
    });

    it.each([
        [[], 'choice_required'],
        [['off'], 'choice_off'],
        [['nothing'], 'choice_off'],
    ])('with the choices %j is refused', (choiceIds, code) => {
        expect(check([want('grill', 1, choiceIds)])).toMatchObject({
            problem: { code },
        });
    });

    it('is refused for an allergen of the dish or of a choice', () => {
        const allergenIdsToAvoid = ['milk'];
        const sale = saleOf([grill, dish('soup', { terms: [milk] })]);
        expect(
            check([want('soup')], { allergenIdsToAvoid, sale }),
        ).toMatchObject({
            problem: { code: 'has_your_allergen', values: { choice: null } },
        });
        expect(
            check([want('grill', 1, ['cheese'])], { allergenIdsToAvoid, sale }),
        ).toMatchObject({
            problem: {
                code: 'has_your_allergen',
                values: { choice: { id: 'cheese' } },
            },
        });
        expect(
            check([want('grill', 1, ['truffle'])], {
                allergenIdsToAvoid,
                sale,
            }),
        ).toHaveProperty('lines');
    });
});

describe('the stock', () => {
    const lines = [rowOf('soup', 2)];
    const sale = saleOf([grill, soup], {
        variant_soup: 3,
        variant_truffle: 2,
    });

    it('counts what is in the cart already', () => {
        expect(check([want('soup')], { sale }, lines)).toHaveProperty('lines');
        expect(check([want('soup', 2)], { sale }, lines)).toEqual({
            problem: {
                code: 'not_enough_stock',
                values: { item: { id: 'soup', name: 'soup' }, left: 1 },
            },
        });
    });

    it('counts a choice over every dish that has it', () => {
        const withTruffle = [rowOf('grill', 2, { choices: [truffle] })];
        expect(
            check([want('grill', 1, ['truffle'])], { sale }, withTruffle),
        ).toEqual({
            problem: {
                code: 'not_enough_stock',
                values: { item: { id: 'truffle', name: 'truffle' }, left: 0 },
            },
        });
        expect(
            check([want('grill', 1, ['garlic'])], { sale }, withTruffle),
        ).toHaveProperty('lines');
    });

    it('does not count the line that is changed twice', () => {
        const leavingIds = ['line_soup'];
        expect(
            check([want('soup', 3)], { leavingIds, sale }, lines),
        ).toHaveProperty('lines');
    });
});

describe('the whole cart', () => {
    it('keeps to the limits when something is added', () => {
        expect(check([want('soup')], {}, [rowOf('soup', 20)])).toMatchObject({
            problem: { code: 'too_many_of_dish' },
        });
    });

    it('may get other choices above a limit that was lowered', () => {
        expect(
            check(
                [want('grill', 5, ['garlic'])],
                {
                    leavingIds: ['line_grill'],
                    limits: OrderingSettings.parse({
                        maxItems: 3,
                        maxPerDish: 3,
                    }),
                },
                [rowOf('grill', 5)],
            ),
        ).toHaveProperty('lines');
    });

    it('has one pickup day for preorders', () => {
        const sale = saleOf([
            dish('soup', preorder('2027-03-06')),
            dish('fries', preorder('2027-03-07')),
            grill,
        ]);
        const lines = [rowOf('soup')];
        expect(check([want('fries')], { sale }, lines)).toEqual({
            problem: {
                code: 'preorder_other_day',
                values: {
                    day: '2027-03-06',
                    dish: { id: 'fries', name: 'fries' },
                },
            },
        });
        expect(
            check([want('grill', 1, ['garlic'])], { sale }, lines),
        ).toHaveProperty('lines');
    });
});

describe('equal lines', () => {
    const garlic = { ...truffle, choiceId: 'garlic' };
    const accepted = {
        choices: [garlic, truffle],
        dishId: 'grill',
        package: null,
        pieceCents: 1320,
        pieces: 2,
        variantId: 'variant_grill',
    };
    const same = rowOf('grill', 1, { choices: [truffle, garlic], position: 4 });

    it('are found whatever the order of the choices', () => {
        expect(isSameDish(accepted, same)).toBe(true);
        expect(isSameDish(accepted, { ...same, choices: [garlic] })).toBe(
            false,
        );
        expect(isSameDish(accepted, { ...same, dishId: 'soup' })).toBe(false);
    });

    it('become one line with more pieces', () => {
        expect(addingLines(cartWith([same]), [accepted], () => 9)).toEqual({
            added: [],
            changed: {
                lineId: 'line_grill',
                update: { quantity: 3 },
                variantId: 'variant_grill',
            },
        });
    });

    it('are not found for another choice, which gets a new line', () => {
        const other = rowOf('grill', 1, { choices: [garlic] });
        expect(addingLines(cartWith([other]), [accepted], () => 9)).toEqual({
            added: [
                {
                    metadata: {
                        choices: accepted.choices,
                        package: null,
                        position: 9,
                    },
                    pieces: 2,
                    unitPrice: '13.20',
                    variantId: 'variant_grill',
                },
            ],
            changed: null,
        });
    });
});

describe('a removed line', () => {
    const cart = cartWith(
        [
            rowOf('grill', 2, { choices: [truffle], position: 0 }),
            rowOf('soup', 1, { position: 1 }),
        ],
        { notes: { ...NEW_NOTES, discountOrder: ['TIEN', 'points'] } },
    );
    const removedLines: RemovedLine[] = rememberRemoved(
        cart,
        'line_soup',
        cart.lines.slice(1),
        NOW,
    );

    it('is remembered with its place, choices and coupons', () => {
        expect(removedLines).toEqual([
            {
                coupons: ['TIEN', 'points'],
                key: 'line_soup',
                lines: [
                    {
                        choices: [],
                        dishId: 'soup',
                        package: null,
                        pieces: 1,
                        position: 1,
                    },
                ],
                position: 1,
                removedAt: NOW.toISOString(),
            },
        ]);
    });

    it('keeps its place free for a new line', () => {
        expect(
            nextPosition({
                lines: cart.lines.slice(0, 1),
                notes: { ...NEW_NOTES, removedLines },
            }),
        ).toBe(2);
        expect(nextPosition({ lines: [], notes: NEW_NOTES })).toBe(0);
    });

    it('comes back once, with the coupons in their old order', () => {
        expect(
            notesAfterRestoring(
                { discountOrder: ['points', 'NIEUW'], removedLines },
                'line_soup',
            ),
        ).toEqual({
            discountOrder: ['TIEN', 'points', 'NIEUW'],
            removedLines: [],
        });
    });

    it('gives its choices back as answers', () => {
        expect(
            answersFrom([
                truffle,
                { ...truffle, choiceId: 'garlic' },
                { ...truffle, choiceId: 'egg', groupId: 'extra' },
            ]),
        ).toEqual([
            { choiceIds: ['truffle', 'garlic'], groupId: 'sauce' },
            { choiceIds: ['egg'], groupId: 'extra' },
        ]);
    });
});

describe('a line that is changed or removed', () => {
    function codeOf(lines: readonly CartRow[]): string | undefined {
        try {
            requireLooseLine({ lines }, 'line_soup');
        } catch (error) {
            return readProblem(error)?.code;
        }
        return undefined;
    }

    it('must be in the cart, outside a package', () => {
        const copy = {
            itemId: 'item_1',
            items: [{ dishId: 'soup', pieces: 1 }],
            key: 'copy_1',
            name: 'Voorbeeld',
            packageId: 'pack_1',
            pieces: 1,
            price: { rule: 'sum' },
        } as const;
        const inPackage = {
            ...copy,
            items: [...copy.items],
        };
        expect(codeOf([rowOf('soup')])).toBeUndefined();
        expect(codeOf([])).toBe('line_gone');
        expect(codeOf([rowOf('soup', 1, { package: inPackage })])).toBe(
            'not_allowed',
        );
    });
});

describe('the key of an action', () => {
    it('is remembered with its answer, and only the last fifty', () => {
        const fifty = Array.from({ length: 50 }, (_, index) => ({
            answer: `line_${index}`,
            key: `key_${index}`,
        }));
        const next = { answer: 'line_new', key: 'key_new' };
        const remembered = rememberAction(fifty, next);
        expect(remembered).toHaveLength(50);
        expect(remembered.at(0)?.key).toBe('key_1');
        expect(remembered.at(-1)).toEqual(next);
    });

    it('is never forgotten for an order that went back into the cart', () => {
        const refill = { answer: 'cart_1', key: refillKey('order_1') };
        const later = Array.from({ length: 60 }, (_, index) => ({
            answer: `line_${index}`,
            key: `key_${index}`,
        }));
        const remembered = later.reduce<HandledAction[]>(rememberAction, [
            refill,
        ]);
        expect(remembered).toHaveLength(51);
        expect(remembered.at(0)).toEqual(refill);
    });
});
