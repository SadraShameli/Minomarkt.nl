import { readProblem } from '@minomarkt/medusa/src/lib/problem';
import { POINTS_MODULE } from '@minomarkt/medusa/src/modules/points/index';
import { pointsExpiringBy } from '@minomarkt/medusa/src/modules/points/lots';
import {
    PointsCause,
    type PointsService,
} from '@minomarkt/medusa/src/modules/points/service';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    PointsExpiry,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const NEVER = { enabled: true, expiry: PointsExpiry.Never, expiryDays: 365 };
const ROLLING = { ...NEVER, expiry: PointsExpiry.Rolling, expiryDays: 1 };
const SOON = new Date('2099-01-01T12:00:00Z');
const AFTER_EXPIRY = new Date('2099-01-01T03:00:00Z');
const MANY = 30;

let shop: StartedShop;
let points: PointsService;

function newId(kind: string): string {
    return `${kind}_${crypto.randomUUID()}`;
}

function add(
    customerId: string,
    amount: number,
    key = newId('key'),
): Promise<void> {
    return points.add(shop.scope, {
        customerId,
        key,
        points: amount,
        reason: 'Verzonnen',
        person: 'user_invented',
        orderId: null,
        expiresAt: null,
    });
}

async function customerWith(amount: number): Promise<string> {
    const customerId = newId('cus');
    await add(customerId, amount);
    return customerId;
}

function hold(
    customerId: string,
    amount: number,
    owner?:
        | { cartId: string; orderId: null }
        | { cartId: string | null; orderId: string },
    mayGoBelowZero = false,
) {
    return points.hold(shop.scope, {
        ...(owner ?? { cartId: newId('cart'), orderId: null }),
        customerId,
        cause: PointsCause.Checkout,
        points: amount,
        pointValueHundredths: 500,
        holdUntil: SOON,
        mayGoBelowZero,
    });
}

function earn(
    customerId: string,
    orderId: string,
    amount: number,
    state: typeof PointsState.Final | typeof PointsState.Pending,
    key = newId('key'),
): Promise<void> {
    return points.earn(shop.scope, {
        customerId,
        orderId,
        key,
        cause: PointsCause.PickedUp,
        points: amount,
        state,
        expiry: NEVER,
    });
}

async function problemOf(work: Promise<unknown>) {
    try {
        await work;
    } catch (error) {
        return readProblem(error);
    }
    return null;
}

beforeAll(async () => {
    shop = await startShop();
    points = shop.scope.resolve<PointsService>(POINTS_MODULE);
});

afterAll(() => shop.stop());

describe('hold', () => {
    it('gives the same points to one of two carts at once', async () => {
        const customerId = await customerWith(100);
        const problems = await Promise.all([
            problemOf(hold(customerId, 80)),
            problemOf(hold(customerId, 80)),
        ]);
        expect(problems).toContainEqual(null);
        expect(problems).toContainEqual({
            code: ProblemCode.PointsTooFew,
            values: { balance: 20 },
        });
        expect(await points.readBalance(customerId)).toEqual({
            balance: 100,
            free: 20,
            pending: 0,
        });
    });

    it('takes once for one cart, with the last number', async () => {
        const customerId = await customerWith(100);
        const cart = { cartId: newId('cart'), orderId: null };
        await hold(customerId, 80, cart);
        await hold(customerId, 80, cart);
        await hold(customerId, 90, cart);
        const { free } = await points.readBalance(customerId);
        expect(free).toBe(10);
    });

    it('takes again after the cart gave its points back', async () => {
        const customerId = await customerWith(100);
        const cart = { cartId: newId('cart'), orderId: null };
        for (let round = 0; round < 2; round += 1) {
            await hold(customerId, 80, cart);
            expect((await points.readBalance(customerId)).free).toBe(20);
            await points.giveBack(shop.scope, {
                ...cart,
                customerId,
                key: newId('key'),
                cause: PointsCause.Checkout,
                points: 'all',
            });
            expect((await points.readBalance(customerId)).free).toBe(100);
        }
    });

    it('goes below zero only when it may', async () => {
        const customerId = await customerWith(30);
        const order = { cartId: null, orderId: newId('order') };
        expect(await problemOf(hold(customerId, 50, order))).toEqual({
            code: ProblemCode.PointsTooFew,
            values: { balance: 30 },
        });
        expect(await hold(customerId, 50, order, true)).toEqual({
            shortBy: 20,
        });
        expect((await points.readBalance(customerId)).free).toBe(-20);
    });
});

describe('the points of an order', () => {
    it('are held, final, back and taken again, each once', async () => {
        const customerId = await customerWith(100);
        const cartId = newId('cart');
        const orderId = newId('order');
        const order = { customerId, orderId };
        const back = {
            ...order,
            cartId,
            key: newId('key'),
            cause: PointsCause.NotPickedUp,
            points: 'all',
        } as const;
        await hold(customerId, 60, { cartId, orderId: null });
        await points.giveOrder(shop.scope, {
            ...order,
            cartId,
            holdUntil: SOON,
        });
        expect(await points.finish(shop.scope, order)).toBe(true);
        expect(await points.finish(shop.scope, order)).toBe(true);
        expect((await points.readBalance(customerId)).balance).toBe(40);
        await points.giveBack(shop.scope, back);
        await points.giveBack(shop.scope, back);
        expect((await points.readBalance(customerId)).balance).toBe(100);
        await hold(customerId, 60, { cartId, orderId });
        await points.finish(shop.scope, order);
        await hold(customerId, 60, { cartId, orderId });
        expect(await points.readBalance(customerId)).toEqual({
            balance: 40,
            free: 40,
            pending: 0,
        });
    });

    it('says so when there is nothing to finish', async () => {
        const customerId = await customerWith(100);
        expect(
            await points.finish(shop.scope, {
                customerId,
                orderId: newId('order'),
            }),
        ).toBe(false);
    });

    it('give back a part, never more than was spent', async () => {
        const customerId = await customerWith(100);
        const orderId = newId('order');
        const order = { customerId, orderId, cartId: null };
        await hold(customerId, 60, order);
        await points.finish(shop.scope, order);
        for (const part of [45, 45]) {
            await points.giveBack(shop.scope, {
                ...order,
                key: newId('key'),
                cause: PointsCause.Refunded,
                points: part,
            });
        }
        expect((await points.readBalance(customerId)).balance).toBe(100);
    });

    it('change while held only through hold', async () => {
        const customerId = await customerWith(100);
        const owner = { orderId: newId('order'), cartId: null };
        await hold(customerId, 60, owner);
        await expect(
            points.giveBack(shop.scope, {
                ...owner,
                customerId,
                key: newId('key'),
                cause: PointsCause.OrderChanged,
                points: 20,
            }),
        ).rejects.toThrow('Change held points with hold');
        expect((await points.readBalance(customerId)).free).toBe(40);
        await hold(customerId, 45, owner);
        expect((await points.readBalance(customerId)).free).toBe(55);
    });

    it('change while pending only through earn', async () => {
        const customerId = newId('cus');
        const orderId = newId('order');
        await earn(customerId, orderId, 23, PointsState.Pending);
        await expect(
            points.reverse(shop.scope, {
                customerId,
                orderId,
                key: newId('key'),
                cause: PointsCause.Refunded,
                points: 5,
            }),
        ).rejects.toThrow('pending points with earn');
        await earn(customerId, orderId, 18, PointsState.Pending);
        expect((await points.readBalance(customerId)).pending).toBe(18);
    });

    it('wait until the pickup, and wait again after a step back', async () => {
        const customerId = newId('cus');
        const orderId = newId('order');
        await earn(customerId, orderId, 23, PointsState.Pending);
        expect(await points.readBalance(customerId)).toEqual({
            balance: 0,
            free: 0,
            pending: 23,
        });
        await earn(customerId, orderId, 23, PointsState.Final);
        expect(await points.readBalance(customerId)).toEqual({
            balance: 23,
            free: 23,
            pending: 0,
        });
        await points.reverse(shop.scope, {
            customerId,
            orderId,
            key: newId('key'),
            cause: PointsCause.StepBack,
            points: 'all',
        });
        await earn(customerId, orderId, 23, PointsState.Pending);
        expect(await points.readBalance(customerId)).toEqual({
            balance: 0,
            free: 0,
            pending: 23,
        });
    });
});

describe('every booking', () => {
    it('is written once per key, also at the same moment', async () => {
        const customerId = newId('cus');
        const key = newId('key');
        await Promise.all([add(customerId, 50, key), add(customerId, 50, key)]);
        expect(
            await points.listPointsEntries({ customer_id: customerId }),
        ).toHaveLength(1);
    });

    it('counts in the balance, also after many rows', async () => {
        const customerId = newId('cus');
        for (let count = 0; count < MANY; count += 1) {
            await add(customerId, 2);
        }
        expect((await points.readBalance(customerId)).balance).toBe(2 * MANY);
    });

    it('by hand never takes more than what is free', async () => {
        const customerId = await customerWith(100);
        await hold(customerId, 80);
        expect(await problemOf(add(customerId, -21))).toEqual({
            code: ProblemCode.PointsTooFew,
            values: { balance: 20 },
        });
        await add(customerId, -20);
    });
});

describe('expire', () => {
    it('takes what is due once, and leaves what is held', async () => {
        const customerId = newId('cus');
        await points.earn(shop.scope, {
            customerId,
            orderId: newId('order'),
            key: newId('key'),
            cause: PointsCause.PickedUp,
            points: 100,
            state: PointsState.Final,
            expiry: ROLLING,
        });
        await hold(customerId, 30);
        const entries = await points.readCounting([customerId, newId('cus')]);
        expect([...entries.keys()]).toEqual([customerId]);
        expect(
            pointsExpiringBy(
                entries.get(customerId) ?? [],
                AFTER_EXPIRY,
                ROLLING,
            ),
        ).toBe(70);
        const night = {
            customerId,
            key: newId('expire'),
            at: AFTER_EXPIRY,
            expiry: ROLLING,
        };
        await points.expire(shop.scope, night);
        await points.expire(shop.scope, night);
        expect(
            await points.listPointsEntries({
                customer_id: customerId,
                kind: PointsKind.Expired,
            }),
        ).toEqual([expect.objectContaining({ points: -70 })]);
        expect(await points.nextExpiry(customerId, ROLLING)).toBeNull();
    });
});
