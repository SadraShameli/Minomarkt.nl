import {
    cartWith,
    rowOf,
} from '@minomarkt/medusa/tests/workflows/cart/shop-cart';
import {
    makeChoice,
    makeDish,
    makeGroup,
} from '@minomarkt/medusa/tests/workflows/menu/examples';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import type {
    Dish,
    Package,
    PackageLine,
} from '@minomarkt/shared/shapes/catalogue';
import {
    DishAvailability,
    PriceRule,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import {
    DepositMode,
    PointsMaximum,
    PointsRounding,
} from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import {
    type LineFacts,
    toCartLines,
    toCartPackages,
} from '~/workflows/cart-reading/cart-lines';
import { limitProblems } from '~/workflows/cart-reading/cart-problems';
import { amountsOf } from '~/workflows/cart/apply-amounts';
import type { CartRow } from '~/workflows/cart/read-cart';

const ITEMS = [
    { dishId: 'toast', pieces: 1 },
    { dishId: 'fries', pieces: 2 },
];

function amountsFor(rows: readonly CartRow[]): Amounts {
    return amountsOf(cartWith(rows), [], {
        depositMode: DepositMode.Separate,
        points: {
            earnRateTenths: 10,
            maximum: { kind: PointsMaximum.None },
            minimumPoints: 50,
            rounding: PointsRounding.Floor,
            valueHundredths: 500,
        },
    });
}

function factsFor(
    rows: readonly CartRow[],
    dishes: readonly Dish[] = ['toast', 'fries', 'soup'].map((id) =>
        makeDish(id),
    ),
    changes: Partial<LineFacts> = {},
): LineFacts {
    return {
        allergenIdsToAvoid: [],
        amounts: amountsFor(rows),
        depositMode: DepositMode.Separate,
        isHeld: false,
        limits: { maxItems: 100, maxPerDish: 20, maxWeightKg: 50 },
        packages: [],
        rows,
        sale: {
            dishes: new Map(
                dishes.map((dish) => [
                    dish.id,
                    {
                        choiceVariantIds: new Map(),
                        dish,
                        variantId: `variant_${dish.id}`,
                    },
                ]),
            ),
            stock: new Map(
                dishes.flatMap(({ id, stock }) =>
                    stock === null ? [] : [[`variant_${id}`, stock] as const],
                ),
            ),
        },
        ...changes,
    };
}

function copyRows(key: string, position: number): CartRow[] {
    const ordered = (itemId: string, pieces: number): PackageLine => ({
        itemId,
        items: ITEMS,
        key,
        name: 'Lunchpakket',
        packageId: 'lunch',
        pieces,
        price: { discountCents: 200, rule: PriceRule.FixedDiscount },
    });
    return [
        rowOf('toast', 1, {
            id: `${key}_toast`,
            package: ordered('item_toast', 1),
            position,
        }),
        rowOf('fries', 2, {
            id: `${key}_fries`,
            package: ordered('item_fries', 2),
            position: position + 1,
        }),
    ];
}

const LUNCH = {
    address: 'lunchpakket',
    googleId: '77',
    id: 'lunch',
    items: ITEMS.map((item, position) => ({
        ...item,
        id: `item_${item.dishId}`,
        position,
    })),
    name: 'Lunchpakket',
    photo: null,
    price: { discountCents: 200, rule: PriceRule.FixedDiscount },
    squarePhoto: null,
} as unknown as Package;

describe('a line', () => {
    it('has its place, price per piece, total and deposit', () => {
        const [line] = toCartLines(
            factsFor([rowOf('toast', 3, { depositCents: 15, position: 4 })]),
        );
        expect(line).toMatchObject({
            depositCents: 45,
            maximumPieces: 20,
            pieceCents: 795,
            pieces: 3,
            position: 4,
            problems: [],
            totalCents: 2385,
            wasPieceCents: null,
        });
    });

    it('shows the old price with the choices in it', () => {
        const choices = [
            {
                choiceId: 'sauce-1',
                groupId: 'sauce',
                groupTitle: 'Saus',
                label: 'Knoflooksaus',
                priceCents: 50,
            },
        ];
        const dish = makeDish('toast', {
            choiceGroups: [
                makeGroup('sauce', { choices: [makeChoice('sauce-1')] }),
            ],
            offer: { endsAt: null, priceCents: 795, wasCents: 995 },
        });
        const [line] = toCartLines(
            factsFor([rowOf('toast', 1, { choices })], [dish]),
        );
        expect(line).toMatchObject({ pieceCents: 845, wasPieceCents: 1045 });
    });

    it('knows whether the dish has options and when it is picked up', () => {
        const preorder = {
            day: '2027-01-09',
            orderUntil: '2027-01-08T11:00:00.000Z',
        };
        const rows = (['toast', 'fries', 'soup'] as const).map((id, position) =>
            rowOf(id, 1, { id, position }),
        );
        const lines = toCartLines(
            factsFor(rows, [
                makeDish('toast', { hasChoices: true, preorder }),
                makeDish('fries'),
            ]),
        );
        expect(lines.map((line) => [line.hasChoices, line.preorder])).toEqual([
            [true, preorder],
            [false, null],
            [false, null],
        ]);
    });

    it('can go no further than the stock that others leave', () => {
        const rows = [
            rowOf('toast', 1, { id: 'one' }),
            rowOf('toast', 2, { id: 'two' }),
        ];
        const lines = toCartLines(
            factsFor(rows, [makeDish('toast', { stock: 5 })]),
        );
        expect(lines.map(({ maximumPieces }) => maximumPieces)).toEqual([3, 4]);
    });

    it('names a dish that left the menu by its own name', () => {
        const [line] = toCartLines(factsFor([rowOf('toast', 2)], []));
        expect(line).toMatchObject({
            address: '',
            maximumPieces: 2,
            problems: [
                {
                    code: ProblemCode.DishGone,
                    values: { dish: { id: 'toast', name: 'toast' } },
                },
            ],
        });
    });

    it('names a choice that is gone by the name it had', () => {
        const choices = [
            {
                choiceId: 'old',
                groupId: 'sauce',
                groupTitle: 'Saus',
                label: 'Oude saus',
                priceCents: 0,
            },
        ];
        const dish = makeDish('toast', { choiceGroups: [makeGroup('sauce')] });
        const [line] = toCartLines(
            factsFor([rowOf('toast', 1, { choices })], [dish]),
        );
        expect(line?.problems).toMatchObject([
            {
                code: ProblemCode.ChoiceOff,
                values: { choice: { id: 'old', name: 'Oude saus' } },
            },
        ]);
    });

    it('is short of stock and holds an allergen at the same time', () => {
        const milk = {
            address: 'melk',
            id: 'milk',
            kind: TermKind.Allergen,
            name: 'Melk',
            position: 0,
            text: '',
        };
        const dish = makeDish('toast', { stock: 1, terms: [milk] });
        const [line] = toCartLines(
            factsFor([rowOf('toast', 2)], [dish], {
                allergenIdsToAvoid: ['milk'],
            }),
        );
        expect(line?.problems.map(({ code }) => code)).toEqual([
            ProblemCode.NotEnoughStock,
            ProblemCode.HasYourAllergen,
        ]);
    });

    it('has no problem while its own order holds the stock', () => {
        const dish = makeDish('toast', {
            availability: DishAvailability.SoldOut,
            stock: 0,
        });
        const [line] = toCartLines(
            factsFor([rowOf('toast')], [dish], { isHeld: true }),
        );
        expect(line?.problems).toEqual([]);
    });
});

describe('a package', () => {
    const rows = [
        rowOf('soup'),
        ...copyRows('first', 1),
        ...copyRows('second', 3),
    ];

    it('is one row for equal copies, with the amounts of them all', () => {
        const packages = toCartPackages(
            factsFor(rows, undefined, { packages: [LUNCH] }),
        );
        expect(packages).toHaveLength(1);
        expect(packages[0]).toMatchObject({
            dishesCents: 2 * (795 + 2 * 333),
            googleId: '77',
            key: 'first',
            maximumPieces: 10,
            pieces: 2,
            position: 1,
            problems: [],
            savingCents: 400,
            totalCents: 2 * (795 + 2 * 333) - 400,
        });
        expect(
            packages[0]?.lines.map(({ itemId, pieces }) => [itemId, pieces]),
        ).toEqual([
            ['item_toast', 2],
            ['item_fries', 4],
        ]);
    });

    it('has choices only when one of its dishes requires one', () => {
        const withGroup = (required: boolean) => [
            makeDish('toast', {
                choiceGroups: [makeGroup('sauce', { required })],
                hasChoices: true,
            }),
            makeDish('fries'),
        ];
        const answers = [true, false].map(
            (required) =>
                toCartPackages(
                    factsFor(copyRows('first', 0), withGroup(required), {
                        packages: [LUNCH],
                    }),
                )[0]?.hasChoices,
        );
        expect(answers).toEqual([true, false]);
    });

    it('is named when it left the menu or got other dishes', () => {
        const codesWith = (packages: readonly Package[]) =>
            toCartPackages(factsFor(rows, undefined, { packages })).flatMap(
                ({ problems }) => problems.map(({ code }) => code),
            );
        expect(codesWith([])).toEqual([ProblemCode.PackageGone]);
        expect(codesWith([{ ...LUNCH, items: LUNCH.items.slice(1) }])).toEqual([
            ProblemCode.PackageIncomplete,
        ]);
        expect(toCartPackages(factsFor(rows))[0]?.maximumPieces).toBe(2);
    });
});

describe('the limits of the whole cart', () => {
    it('count the dishes in packages too', () => {
        const rows = [rowOf('fries', 19), ...copyRows('first', 1)];
        expect(limitProblems(rows, factsFor(rows))).toEqual([
            {
                code: ProblemCode.TooManyOfDish,
                values: { dish: { id: 'fries', name: 'fries' }, maximum: 20 },
            },
        ]);
    });
});
