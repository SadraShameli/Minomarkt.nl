import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState } from '@minomarkt/shared/values/order';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { makeReady } from '../../../apps/medusa/src/workflows/orders/make-ready.ts';
import { startPreparing } from '../../../apps/medusa/src/workflows/orders/start-preparing.ts';
import { type StartedShop, startShop } from '../start.ts';
import {
    askedBy,
    inventDish,
    type InventedDish,
    inventOrder,
    inventStaff,
    problemOf,
} from './invented-order.ts';

const day = addDays(dayOf(new Date()), 2);

let shop: StartedShop;
let dish: InventedDish;
let sam: Awaited<ReturnType<typeof inventStaff>>;
let orderId: string;

function prepare() {
    return startPreparing(shop.scope).run({
        input: { ...askedBy(sam), orderId },
    });
}

function ready() {
    return makeReady(shop.scope).run({ input: { ...askedBy(sam), orderId } });
}

async function countStock(stocked: number): Promise<string> {
    const { scope } = shop;
    await scope
        .resolve(Modules.PRODUCT)
        .updateProductVariants(dish.variantId, { manage_inventory: true });
    const inventory = scope.resolve(Modules.INVENTORY);
    const { id } = await inventory.createInventoryItems({ sku: 'soep' });
    const [location] = await scope
        .resolve(Modules.STOCK_LOCATION)
        .listStockLocations({});
    await inventory.createInventoryLevels({
        inventory_item_id: id,
        location_id: location?.id ?? '',
        stocked_quantity: stocked,
    });
    await scope.resolve(ContainerRegistrationKeys.LINK).create({
        [Modules.PRODUCT]: { variant_id: dish.variantId },
        [Modules.INVENTORY]: { inventory_item_id: id },
        data: { required_quantity: 1 },
    });
    return id;
}

beforeAll(async () => {
    shop = await startShop();
    dish = await inventDish(shop.scope);
    sam = await inventStaff(shop.scope, Role.Staff);
    orderId = await inventOrder(shop.scope, dish, {
        day,
        end: '18:15',
        start: '18:00',
    });
});

afterAll(() => shop.stop());

describe('preparing and ready', () => {
    it('refuses ready before preparing', async () => {
        expect(await problemOf(ready())).toMatchObject({
            code: ProblemCode.NotPossibleNow,
            values: { state: OrderState.Received },
        });
    });

    it('is done by one of two people, and names that person', async () => {
        const problems = await Promise.all([
            problemOf(prepare()),
            problemOf(prepare()),
        ]);
        expect(problems).toContain(null);
        expect(problems).toContainEqual({
            code: ProblemCode.AlreadyDone,
            values: {
                at: expect.any(String),
                person: 'Sam',
                state: OrderState.Preparing,
            },
        });
    });

    it('takes a dish that got a stock number after the order', async () => {
        const itemId = await countStock(5);
        await ready();
        const [level] = await shop.scope
            .resolve(Modules.INVENTORY)
            .listInventoryLevels({ inventory_item_id: itemId });
        expect(Number(level?.stocked_quantity)).toBe(4);
        expect(Number(level?.reserved_quantity)).toBe(0);
    });

    it('tells the customer once, also when it is asked again', async () => {
        expect(await problemOf(ready())).toMatchObject({
            code: ProblemCode.AlreadyDone,
        });
        const messages = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({ key: { $like: `order:${orderId}:order_ready%` } });
        expect(messages.map(({ key }) => key).toSorted()).toEqual([
            `order:${orderId}:order_ready`,
            `order:${orderId}:order_ready_sms`,
        ]);
    });
});
