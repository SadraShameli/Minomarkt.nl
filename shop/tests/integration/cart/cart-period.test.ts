import { randomUUID } from 'node:crypto';

import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { differenceInHours } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { removeOldCarts } from '../../../apps/medusa/src/workflows/running/clean-up/carts.ts';
import { accountsOf, newAddress } from '../account/accounts.ts';
import type { MadeProduct } from '../catalogue/catalogue.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeDish, passHours, saveSetting, Visitor } from './cart-shop.ts';

let shop: StartedShop;
let soup: MadeProduct;

async function filledCart(customerId?: string): Promise<Visitor> {
    const visitor = await Visitor.withCart(shop, customerId);
    await visitor.order(soup.productId);
    return visitor;
}

async function hoursLeft(visitor: Visitor): Promise<number> {
    const { keptUntil } = await visitor.read();
    return differenceInHours(keptUntil, new Date(), {
        roundingMethod: 'round',
    });
}

async function cleanUpAfter(visitor: Visitor, hours: number): Promise<void> {
    await passHours(shop.scope, visitor.cartId, hours);
    await removeOldCarts(shop.scope);
}

async function isGone(visitor: Visitor): Promise<boolean> {
    const { problem } = await visitor.refusedReading();
    return problem.code === ProblemCode.NotFound;
}

beforeAll(async () => {
    shop = await startShop();
    soup = await makeDish(shop.scope, 'Soep', 5);
});

afterAll(() => shop.stop());

describe('how long a cart lives', () => {
    it('counts 2 days from the last change, not from the first', async () => {
        const visitor = await filledCart();
        expect(await hoursLeft(visitor)).toBe(48);
        await cleanUpAfter(visitor, 23);
        expect(await hoursLeft(visitor)).toBe(25);
        await visitor.order(soup.productId);
        expect(await hoursLeft(visitor)).toBe(48);
    });

    it('stays after a look that made its cookie longer', async () => {
        const visitor = await filledCart();
        await cleanUpAfter(visitor, 30);
        await visitor.change('visit');
        expect(await hoursLeft(visitor)).toBe(48);
        await cleanUpAfter(visitor, 34);
        expect(await hoursLeft(visitor)).toBe(14);
        await cleanUpAfter(visitor, 16);
        expect(await isGone(visitor)).toBe(true);
    });

    it('is 7 days with an account, also for the cart it takes over', async () => {
        const id = await accountsOf(shop).makeAccount(newAddress());
        const visitor = await filledCart();
        await visitor.signIn(id);
        await visitor.join();
        expect(await hoursLeft(visitor)).toBe(168);
        await cleanUpAfter(visitor, 160);
        const elsewhere = await Visitor.withCart(shop, id);
        expect(elsewhere.cartId).toBe(visitor.cartId);
        expect(await hoursLeft(elsewhere)).toBe(168);
    });

    it('keeps its promise when the owner chooses fewer days', async () => {
        const visitor = await filledCart();
        await saveSetting(shop.scope, SettingGroup.Ordering, { cartDays: 1 });
        await cleanUpAfter(visitor, 40);
        expect(await hoursLeft(visitor)).toBe(8);
        await cleanUpAfter(visitor, 10);
        expect(await isGone(visitor)).toBe(true);
    });

    it('is not made longer by the same press twice', async () => {
        const visitor = await filledCart();
        const key = randomUUID();
        await visitor.change('visit', {}, key);
        await passHours(shop.scope, visitor.cartId, 5);
        await visitor.change('visit', {}, key);
        expect(await hoursLeft(visitor)).toBeLessThan(48);
    });
});
