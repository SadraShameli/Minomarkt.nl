import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Package } from '@minomarkt/shared/shapes/catalogue';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { PriceRule } from '@minomarkt/shared/values/catalogue';
import { OrderSource } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import { type AgainTools, planAgain } from '~/workflows/account/order-again';
import { originOf, rememberLink } from '~/workflows/account/order-origin';

import { cartWith, rowOf } from '../cart/shop-cart.ts';

const MENU: Package = {
    ...({} as Package),
    address: 'menu-voor-een',
    googleId: '77',
    id: 'prod_menu',
    items: [
        { dishId: 'grill', id: 'item_grill', pieces: 1, position: 0 },
        { dishId: 'beer', id: 'item_beer', pieces: 1, position: 1 },
    ],
    name: 'Menu voor een',
    price: { discountCents: 200, rule: PriceRule.FixedDiscount },
};

const CENTS: Readonly<Record<string, number>> = {
    beer: 370,
    fries: 333,
    grill: 1245,
    soup: 550,
};

let refusals: Record<string, () => never>;
let isPackageGone: boolean;

const tools: AgainTools = {
    addressOf: async () => (isPackageGone ? null : MENU.address),
    check: async (cart, wanted) => {
        const pieces = [...cart.lines, ...wanted].reduce(
            (sum, line) => sum + line.pieces,
            0,
        );
        if (pieces > 10) {
            throwProblem(ProblemCode.TooManyItems, { maximum: 10 });
        }
        return wanted.map(({ dishId, package: ofPackage, pieces: amount }) => {
            refusals[dishId]?.();
            return {
                choices: [],
                dishId,
                package: ofPackage,
                pieceCents: CENTS[dishId] ?? 0,
                pieces: amount,
                variantId: `variant_${dishId}`,
            };
        });
    },
    packageForSale: async () =>
        isPackageGone ? throwProblem(ProblemCode.PackageGone, {}) : MENU,
};

function ordered(
    dishId: string,
    pieces = 1,
    changes: Partial<OrderLine> = {},
): OrderLine {
    return {
        ...({} as OrderLine),
        address: dishId,
        choices: [],
        dishId,
        googleId: `google_${dishId}`,
        id: `old_${dishId}`,
        name: dishId,
        package: null,
        pieces,
        ...changes,
    };
}

function copyOfMenu(key: string): OrderLine[] {
    return ['grill', 'beer'].map((dishId) =>
        ordered(dishId, 1, {
            package: {
                itemId: `item_${dishId}`,
                items: null,
                key,
                name: MENU.name,
                packageId: MENU.id,
                pieces: 1,
                price: null,
            },
        }),
    );
}

function off(name: string) {
    return () =>
        throwProblem(ProblemCode.DishOff, { dish: { id: name, name } });
}

beforeEach(() => {
    refusals = {};
    isPackageGone = false;
});

describe('ordering again', () => {
    it('puts the dishes next to what is there, at the price of today', async () => {
        const cart = cartWith([
            rowOf('soup', 2, { id: 'line_soup', position: 4 }),
        ]);
        const { again, change } = await planAgain(
            cart,
            [ordered('soup', 1), ordered('grill', 2)],
            tools,
        );
        expect(again.added).toEqual([
            {
                googleId: 'google_soup',
                name: 'soup',
                priceCents: 550,
                quantity: 1,
            },
            {
                googleId: 'google_grill',
                name: 'grill',
                priceCents: 1245,
                quantity: 2,
            },
        ]);
        expect(change.rewritten).toEqual([
            { data: { quantity: 3 }, lineId: 'line_soup' },
        ]);
        expect(change.added).toEqual([
            expect.objectContaining({
                metadata: { choices: [], package: null, position: 5 },
                pieces: 2,
                unitPrice: '12.45',
            }),
        ]);
    });

    it('adds up two equal lines of the order', async () => {
        const { change } = await planAgain(
            cartWith([]),
            [ordered('soup', 1), ordered('soup', 2)],
            tools,
        );
        expect(change.added).toEqual([expect.objectContaining({ pieces: 3 })]);
    });

    it('names a dish that cannot be ordered, and adds the rest', async () => {
        refusals.soup = off('soup');
        const { again } = await planAgain(
            cartWith([]),
            [ordered('soup'), ordered('grill')],
            tools,
        );
        expect(again.added).toHaveLength(1);
        expect(again.skipped).toEqual([
            {
                address: 'soup',
                name: 'soup',
                problem: {
                    code: 'dish_off',
                    values: { dish: { id: 'soup', name: 'soup' } },
                },
            },
        ]);
    });

    it('never replaces a choice of which nothing is known', async () => {
        const { again, change } = await planAgain(
            cartWith([]),
            [
                ordered('soup', 1, {
                    choices: [
                        {
                            choiceId: null,
                            groupId: null,
                            groupTitle: 'Brood',
                            label: 'Turks brood',
                            priceCents: 0,
                        },
                    ],
                }),
            ],
            tools,
        );
        expect(again.skipped[0]?.problem.code).toBe('choice_off');
        expect(change.added).toEqual([]);
    });

    it('names a dish of the old shop that is gone', async () => {
        const { again } = await planAgain(
            cartWith([]),
            [ordered('soup', 1, { address: null, dishId: null })],
            tools,
        );
        expect(again.skipped).toEqual([
            expect.objectContaining({
                address: null,
                problem: matching(
                    expect.objectContaining({ code: 'dish_gone' }),
                ),
            }),
        ]);
    });

    it('adds what fits and names the rest with the limit', async () => {
        const { again } = await planAgain(
            cartWith([rowOf('fries', 8)]),
            [ordered('soup', 2), ordered('grill', 1)],
            tools,
        );
        expect(again.added.map(({ name }) => name)).toEqual(['soup']);
        expect(again.skipped[0]?.problem).toEqual({
            code: 'too_many_items',
            values: { maximum: 10 },
        });
    });

    it('leaves the cart alone when nothing is left', async () => {
        refusals.soup = off('soup');
        const { again, change } = await planAgain(
            cartWith([rowOf('fries')]),
            [ordered('soup'), ordered('beer', 0)],
            tools,
        );
        expect(again.added).toEqual([]);
        expect(change).toMatchObject({
            added: [],
            refresh: null,
            rewritten: [],
        });
    });
});

describe('ordering a package again', () => {
    it('keeps it a package, each copy with an own key', async () => {
        const { again, change } = await planAgain(
            cartWith([]),
            [...copyOfMenu('one'), ...copyOfMenu('two')],
            tools,
        );
        expect(again.added).toEqual(
            Array.from({ length: 2 }, () => ({
                googleId: 'bundle_77',
                name: MENU.name,
                priceCents: 1415,
                quantity: 1,
            })),
        );
        const keys = change.added.map(({ metadata }) => metadata.package?.key);
        expect(keys).toHaveLength(4);
        expect(new Set(keys).size).toBe(2);
        expect(keys).not.toContain('one');
    });

    it.each([
        [
            'is gone',
            () => {
                isPackageGone = true;
            },
            { address: null, code: 'package_gone', dishes: 2 },
        ],
        [
            'has a dish that is off',
            () => {
                refusals.beer = off('beer');
            },
            { address: MENU.address, code: 'dish_off', dishes: 1 },
        ],
    ])('gives its dishes one by one when it %s', async (_, prepare, wanted) => {
        prepare();
        const { again, change } = await planAgain(
            cartWith([]),
            [...copyOfMenu('one'), ...copyOfMenu('two')],
            tools,
        );
        expect(again.separated).toEqual([
            {
                address: wanted.address,
                name: MENU.name,
                problem: matching(
                    expect.objectContaining({ code: wanted.code }),
                ),
            },
        ]);
        expect(change.added).toHaveLength(wanted.dishes);
        expect(
            change.added.every(({ metadata }) => metadata.package === null),
        ).toBe(true);
    });

    it('gives its dishes one by one when its contents changed', async () => {
        const [grill] = copyOfMenu('one');
        const { again } = await planAgain(
            cartWith([]),
            grill ? [grill] : [],
            tools,
        );
        expect(again.separated[0]?.problem.code).toBe('package_incomplete');
        expect(again.added.map(({ name }) => name)).toEqual(['grill']);
    });

    it('stays out as a whole when the cart is full', async () => {
        const { again, change } = await planAgain(
            cartWith([rowOf('fries', 9)]),
            copyOfMenu('one'),
            tools,
        );
        expect(again.separated).toEqual([]);
        expect(again.skipped).toEqual([
            expect.objectContaining({ name: MENU.name }),
        ]);
        expect(change.added).toEqual([]);
    });
});

describe('the origin of an order from a link', () => {
    const kept = new Map<string, unknown>();
    const cache = {
        get: async ({ key }: { key: string }) => kept.get(key),
        set: vi.fn(async ({ data, key }: { data: unknown; key: string }) => {
            kept.set(key, data);
        }),
    };
    const scope = { resolve: () => cache } as unknown as MedusaContainer;
    const direct = { detail: '', source: OrderSource.Direct };

    it('counts for two hours, for that cart alone', async () => {
        await rememberLink(scope, 'cart_1');
        expect(cache.set.mock.calls[0]?.[0]).toMatchObject({ ttl: 7200 });
        expect(await originOf(scope, 'cart_1', direct)).toEqual({
            detail: '',
            source: 'reorder_link',
        });
        expect(await originOf(scope, 'cart_2', direct)).toEqual(direct);
    });
});
