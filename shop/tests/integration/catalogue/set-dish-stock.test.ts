import { randomUUID } from 'node:crypto';

import { ProductStatus } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Actor, StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VatClass } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { readLastVersionId } from '../../../apps/medusa/src/workflows/catalogue/read-version.ts';
import { saveDish } from '../../../apps/medusa/src/workflows/catalogue/save-dish.ts';
import { readDishVariantId } from '../../../apps/medusa/src/workflows/catalogue/dish-variant.ts';
import {
    type DishStock,
    type DishStockBody,
    readDishStock,
    type SavedDishStock,
    setDishStock,
} from '../../../apps/medusa/src/workflows/catalogue/set-dish-stock.ts';
import type { DishChange } from '../../../apps/medusa/src/workflows/catalogue/schemas.ts';
import { makeReady } from '../../../apps/medusa/src/workflows/orders/make-ready.ts';
import { startPreparing } from '../../../apps/medusa/src/workflows/orders/start-preparing.ts';
import { askedBy, inventStaff } from '../money/invented-order.ts';
import { inputFor, newCart, place } from '../money/ordering.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    makeCategory,
    makeOwner,
    problemOf,
    signIn,
} from './catalogue.ts';

const PIECES = 2;

let shop: StartedShop;
let owner: StaffPerson;
let staff: Actor;
let categoryId: string;

async function numberOf(productId: string): Promise<DishStock> {
    return readDishStock(
        shop.scope,
        await readDishVariantId(shop.scope, productId),
    );
}

async function setStock(
    productId: string,
    stock: Omit<DishStockBody, 'version'>,
): Promise<SavedDishStock> {
    const version = await readLastVersionId(shop.scope, productId);
    const { number: seen_number } = await numberOf(productId);
    const { result } = await setDishStock(shop.scope).run({
        input: {
            ...actOf(owner),
            productId,
            stock: { seen_number, ...stock, version },
        },
    });
    return result;
}

async function save(
    productId: string | null,
    change: DishChange,
): Promise<string> {
    const { result } = await saveDish(shop.scope).run({
        input: {
            ...actOf(owner),
            change,
            productId,
            version:
                productId === null
                    ? null
                    : await readLastVersionId(shop.scope, productId),
        },
    });
    return result.productId;
}

async function newDish(): Promise<string> {
    const id = await save(null, {
        allergens_checked: true,
        category_ids: [categoryId],
        handle: `soep-${randomUUID()}`,
        price_cents: 550,
        title: 'Soep',
        vat_class: VatClass.Low,
    });
    return save(id, { status: ProductStatus.PUBLISHED });
}

async function order(dishId: string): Promise<string> {
    const cartId = await newCart(shop.scope, dishId);
    const input = await inputFor(shop.scope, cartId);
    return (await place(shop.scope, input)).orderId;
}

async function bringToReady(orderId: string): Promise<void> {
    await startPreparing(shop.scope).run({
        input: { ...askedBy(staff), orderId },
    });
    await makeReady(shop.scope).run({
        input: { ...askedBy(staff), orderId },
    });
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
    staff = await inventStaff(shop.scope, Role.Staff);
    categoryId = await makeCategory(shop.scope);
});

afterAll(async () => {
    await shop?.stop();
});

describe('the stock number of a dish', () => {
    it('is unlimited until it gets a number, and again without', async () => {
        const id = await newDish();
        expect(await setStock(id, { number: 5 })).toMatchObject({
            free: 5,
            held: 0,
            number: 5,
        });
        expect(await setStock(id, { number: 0 })).toMatchObject({ number: 0 });
        expect(await setStock(id, { number: null })).toMatchObject({
            free: null,
            number: null,
        });
        expect(await setStock(id, { number: 7 })).toMatchObject({ number: 7 });
    });

    it('names what open orders hold, also above the number', async () => {
        const id = await newDish();
        await setStock(id, { number: 5 });
        const orderId = await order(id);
        expect(await setStock(id, { number: 1 })).toMatchObject({
            free: 1 - PIECES,
            held: PIECES,
            number: 1,
        });
        await setStock(id, { number: null });
        expect(await setStock(id, { number: 4 })).toMatchObject({
            free: 4 - PIECES,
            held: PIECES,
        });
        await bringToReady(orderId);
        expect(await setStock(id, {})).toMatchObject({
            free: 4 - PIECES,
            held: 0,
            number: 4 - PIECES,
        });
    });

    it('may come while an order without a number is open', async () => {
        const id = await newDish();
        const orderId = await order(id);
        await setStock(id, { number: 3 });
        await bringToReady(orderId);
        expect(await setStock(id, {})).toMatchObject({
            held: 0,
            number: 3 - PIECES,
        });
    });

    it('may go below zero only when the owner allows it', async () => {
        const id = await newDish();
        await setStock(id, { number: 0 });
        expect((await problemOf(order(id)))?.code).toBe(
            ProblemCode.NotEnoughStock,
        );
        await setStock(id, { allow_backorder: true });
        await order(id);
        expect(await setStock(id, {})).toMatchObject({
            free: -PIECES,
            number: 0,
        });
    });

    it('keeps one per order as a limit of the cart', async () => {
        const id = await newDish();
        const saved = await setStock(id, {
            low_stock_at: 4,
            one_per_order: true,
        });
        expect(saved.fields.length).toBeGreaterThan(0);
        expect((await problemOf(newCart(shop.scope, id)))?.code).toBe(
            ProblemCode.TooManyOfDish,
        );
    });
});

describe('a preorder', () => {
    it('cannot go below zero, and warns without a number', async () => {
        const id = await newDish();
        await save(id, {
            details: {
                order_until: '2099-01-08T12:00:00.000Z',
                preorder_day: '2099-01-09',
            },
        });
        expect(
            (await problemOf(setStock(id, { allow_backorder: true })))?.code,
        ).toBe(ProblemCode.DetailsMissing);
        expect(await setStock(id, {})).toMatchObject({
            isPreorderWithoutStock: true,
        });
        expect(await setStock(id, { number: 9 })).toMatchObject({
            isPreorderWithoutStock: false,
        });
    });
});

describe('a number that was typed while dishes were sold', () => {
    it('is refused with the number of now, and counts after a look', async () => {
        const id = await newDish();
        await setStock(id, { number: 10 });
        await bringToReady(await order(id));
        const now = 10 - PIECES;
        const problem = await problemOf(
            setStock(id, { number: 15, seen_number: 10 }),
        );
        expect(problem).toEqual({
            code: ProblemCode.StockChanged,
            values: { name: 'Soep', now },
        });
        expect(await numberOf(id)).toMatchObject({ number: now });
        expect(
            await setStock(id, { number: 15, seen_number: now }),
        ).toMatchObject({ number: 15 });
    });

    it('counts at once while the order is only held', async () => {
        const id = await newDish();
        await setStock(id, { number: 10 });
        await order(id);
        expect(
            await setStock(id, { number: 15, seen_number: 10 }),
        ).toMatchObject({ free: 15 - PIECES, held: PIECES, number: 15 });
    });

    it('is refused when someone else typed one first', async () => {
        const id = await newDish();
        await setStock(id, { number: 10 });
        await setStock(id, { number: 4 });
        expect(
            await problemOf(setStock(id, { number: 12, seen_number: 10 })),
        ).toMatchObject({ values: { now: 4 } });
        await setStock(id, { number: null });
        expect(
            await problemOf(setStock(id, { number: 12, seen_number: 4 })),
        ).toMatchObject({ values: { now: null } });
    });

    it('is left alone when only a limit changes', async () => {
        const id = await newDish();
        await setStock(id, { number: 10 });
        await bringToReady(await order(id));
        await setStock(id, { low_stock_at: 3, seen_number: 10 });
        expect(await numberOf(id)).toMatchObject({ number: 10 - PIECES });
    });

    it('keeps what was sold when the save is undone', async () => {
        const id = await newDish();
        await setStock(id, { number: 10 });
        const orderId = await order(id);
        const { transaction } = await setDishStock(shop.scope).run({
            input: {
                ...actOf(owner),
                productId: id,
                stock: {
                    number: 15,
                    seen_number: 10,
                    version: await readLastVersionId(shop.scope, id),
                },
            },
        });
        await bringToReady(orderId);
        await setDishStock(shop.scope).cancel({ transaction });
        expect(await numberOf(id)).toMatchObject({ number: 10 - PIECES });
    });
});

describe('setting stock', () => {
    it('is written down once, and not when nothing changed', async () => {
        const id = await newDish();
        await setStock(id, { number: 6 });
        await setStock(id, { number: 6 });
        const log = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({ action: StaffAction.DishStock, subject: id });
        expect(log).toMatchObject([
            { details: { newNumber: 6, oldNumber: null } },
        ]);
    });

    it('refuses a dish that someone else changed meanwhile', async () => {
        const id = await newDish();
        const version = await readLastVersionId(shop.scope, id);
        await setStock(id, { one_per_order: true });
        const late = setDishStock(shop.scope).run({
            input: {
                ...actOf(owner),
                productId: id,
                stock: { number: 1, version },
            },
        });
        expect((await problemOf(late))?.code).toBe(
            ProblemCode.ChangedMeanwhile,
        );
    });

    it('is for the owner, at its address', async () => {
        const id = await newDish();
        const path = `/admin/shop/dishes/${id}/stock`;
        const version = await readLastVersionId(shop.scope, id);
        const asOwner = await signIn(shop, Role.Owner);
        const asStaff = await signIn(shop, Role.Staff);
        expect(
            (await asStaff('POST', path, { number: 2, version })).status,
        ).toBe(403);
        expect(
            await asOwner('POST', path, { number: 2, version }),
        ).toMatchObject({ answer: { number: 2 }, status: 200 });
        const { data } = await shop.scope.resolve('query').graph({
            entity: 'product_variant',
            fields: ['manage_inventory'],
            filters: { product_id: id },
        });
        expect(data).toMatchObject([{ manage_inventory: true }]);
    });
});
