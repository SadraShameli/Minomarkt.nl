import { ProblemCode } from '@minomarkt/shared/problems';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { accountsOf, newAddress } from '../account/accounts.ts';
import type { MadeProduct } from '../catalogue/catalogue.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    type MadePackage,
    makeDish,
    makePackage,
    Visitor,
} from './cart-shop.ts';

const MOST_ITEMS = 100;
const MOST_OF_DISH = 20;

let shop: StartedShop;
let dishes: MadeProduct[];
let toast: MadeProduct;
let heavy: MadeProduct;
let single: MadeProduct;
let lunch: MadePackage;

async function fill(visitor: Visitor, pieces: number): Promise<void> {
    let left = pieces;
    for (const { productId } of dishes) {
        const now = Math.min(left, MOST_OF_DISH);
        if (now <= 0) {
            continue;
        }
        await visitor.order(productId, now);
        left -= now;
    }
}

function newMember(): Promise<string> {
    return accountsOf(shop).makeAccount(newAddress());
}

beforeAll(async () => {
    shop = await startShop();
    const { scope } = shop;
    dishes = [];
    for (let place = 0; place < MOST_ITEMS / MOST_OF_DISH; place += 1) {
        dishes.push(await makeDish(scope, `Gerecht ${place}`, 5));
    }
    toast = await makeDish(scope, 'Toast', 7.95);
    heavy = await makeDish(scope, 'Zware schaal', 20, { weight: 5000 });
    single = await makeDish(scope, 'Taart', 25, {
        details: { one_per_order: true },
    });
    lunch = await makePackage(scope, [[toast.productId, 2]], 100);
});

afterAll(() => shop.stop());

describe('at most 100 items', () => {
    it('counts them all, by adding and by changing', async () => {
        const visitor = await Visitor.withCart(shop);
        await fill(visitor, MOST_ITEMS - 1);
        const full = await visitor.order(toast.productId);
        expect(full).toMatchObject({ count: MOST_ITEMS, problems: [] });
        const line = full.lines.find(({ name }) => name === 'Toast');
        expect(line?.maximumPieces).toBe(1);
        const { cart, problem } = await visitor.refused(`lines/${line?.id}`, {
            pieces: 2,
        });
        expect(problem).toEqual({
            code: ProblemCode.TooManyItems,
            values: { maximum: MOST_ITEMS },
        });
        expect(cart?.count).toBe(MOST_ITEMS);
        expect(
            await visitor.codeOf('dishes', {
                choices: [],
                dishId: toast.productId,
                pieces: 1,
            }),
        ).toBe(ProblemCode.TooManyItems);
    });

    it('counts the dishes in a package', async () => {
        const visitor = await Visitor.withCart(shop);
        await fill(visitor, MOST_ITEMS - 1);
        const { cart, problem } = await visitor.refused('packages', {
            items: lunch.itemIds.map((itemId) => ({ choices: [], itemId })),
            packageId: lunch.packageId,
            pieces: 1,
        });
        expect(problem.code).toBe(ProblemCode.TooManyItems);
        expect(cart?.packages).toEqual([]);
    });

    it('refuses an undo that no longer fits', async () => {
        const visitor = await Visitor.withCart(shop);
        const first = await visitor.order(toast.productId, 2);
        const lineId = first.lines[0]?.id ?? '';
        const without = await visitor.remove(`lines/${lineId}`);
        await fill(visitor, MOST_ITEMS - 1);
        const [removed] = without.removed;
        const { cart, problem } = await visitor.refused(
            `lines/${removed?.key}/restore`,
        );
        expect(problem.code).toBe(ProblemCode.TooManyItems);
        expect(cart?.removed).toEqual([removed]);
    });
});

describe('at most 20 of one dish', () => {
    it('counts loose dishes and those in packages together', async () => {
        const visitor = await Visitor.withCart(shop);
        await visitor.orderPackage(lunch, 2);
        const cart = await visitor.order(toast.productId, MOST_OF_DISH - 4);
        expect(cart.lines[0]?.maximumPieces).toBe(MOST_OF_DISH - 4);
        expect(cart.packages[0]?.maximumPieces).toBe(2);
        const refused = {
            code: ProblemCode.TooManyOfDish,
            values: {
                dish: { id: toast.productId, name: 'Toast' },
                maximum: MOST_OF_DISH,
            },
        };
        const byLine = await visitor.refused(`lines/${cart.lines[0]?.id}`, {
            pieces: MOST_OF_DISH - 3,
        });
        const byPackage = await visitor.refused(
            `packages/${cart.packages[0]?.key}`,
            { pieces: 3 },
        );
        expect(byLine.problem).toEqual(refused);
        expect(byPackage.problem).toEqual(refused);
    });

    it('is one for a dish that may be there once', async () => {
        const visitor = await Visitor.withCart(shop);
        const cart = await visitor.order(single.productId);
        expect(cart.lines[0]?.maximumPieces).toBe(1);
        const { problem } = await visitor.refused(
            `lines/${cart.lines[0]?.id}`,
            { pieces: 2 },
        );
        expect(problem).toMatchObject({
            code: ProblemCode.TooManyOfDish,
            values: { maximum: 1 },
        });
    });
});

describe('at most 50 kg', () => {
    it('is reached exactly and not passed', async () => {
        const visitor = await Visitor.withCart(shop);
        const cart = await visitor.order(heavy.productId, 10);
        expect(cart.lines[0]?.maximumPieces).toBe(10);
        const { problem } = await visitor.refused(
            `lines/${cart.lines[0]?.id}`,
            { pieces: 11 },
        );
        expect(problem).toEqual({
            code: ProblemCode.TooHeavy,
            values: { maximumKg: 50 },
        });
    });
});

describe('two carts over a limit together', () => {
    it('keep everything and name the limit until it fits', async () => {
        const customerId = await newMember();
        const account = await Visitor.withCart(shop, customerId);
        await account.order(toast.productId, 15);
        const guest = await Visitor.withCart(shop);
        await guest.order(toast.productId, 10);
        await guest.signIn(customerId);
        const joined = await guest.joinCarts();
        expect(joined.lines).toMatchObject([
            { maximumPieces: MOST_OF_DISH, pieces: 25 },
        ]);
        expect(joined.problems).toEqual([
            {
                code: ProblemCode.TooManyOfDish,
                values: {
                    dish: { id: toast.productId, name: 'Toast' },
                    maximum: MOST_OF_DISH,
                },
            },
        ]);
        const line = `lines/${joined.lines[0]?.id}`;
        const lower = await guest.change(line, { pieces: 24 });
        expect(lower.problems).toHaveLength(1);
        const fits = await guest.change(line, { pieces: MOST_OF_DISH });
        expect(fits.problems).toEqual([]);
    });
});
