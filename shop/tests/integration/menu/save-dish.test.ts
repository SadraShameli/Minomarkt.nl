import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { readProblem } from '../../../apps/medusa/src/lib/problem.ts';
import {
    readSavedDishes,
    saveDishForCustomer,
} from '../../../apps/medusa/src/workflows/menu/save-dish-for-customer.ts';
import { DISH_MODULE } from '../../../apps/medusa/src/modules/dish/index.ts';
import type { DishService } from '../../../apps/medusa/src/modules/dish/service.ts';
import { type StartedShop, startShop } from '../start.ts';

let shop: StartedShop;
let customerId: string;
let dishIds: string[];
let number = 0;

async function makeDish(): Promise<string> {
    number += 1;
    const product = await shop.scope.resolve(Modules.PRODUCT).createProducts({
        status: ProductStatus.PUBLISHED,
        title: `Verzonnen gerecht ${number}`,
    });
    await shop.scope
        .resolve<DishService>(DISH_MODULE)
        .createDishDetails({ product_id: product.id });
    return product.id;
}

async function save(
    dishId: string,
    saved = true,
    position: number | null = null,
): Promise<string[]> {
    const { result } = await saveDishForCustomer(shop.scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            wish: { dishId, position, saved },
        },
    });
    return result.dishIds;
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    number += 1;
    const customer = await shop.scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({ email: `klant-${number}@example.test` });
    customerId = customer.id;
    dishIds = [await makeDish(), await makeDish(), await makeDish()];
});

describe('save-dish-for-customer', () => {
    it('keeps the order in which dishes were saved', async () => {
        for (const dishId of dishIds) {
            await save(dishId);
        }
        expect(await readSavedDishes(shop.scope, customerId)).toEqual({
            dishIds,
        });
    });

    it('saves a dish once, also when it is pressed twice at once', async () => {
        const [first = ''] = dishIds;
        await Promise.all([save(first), save(first)]);
        expect(await save(first)).toEqual([first]);
    });

    it('puts a removed dish back in its old place', async () => {
        for (const dishId of dishIds) {
            await save(dishId);
        }
        const [first = '', second = '', third = ''] = dishIds;
        expect(await save(second, false)).toEqual([first, third]);
        expect(await save(second, true, 1)).toEqual(dishIds);
    });

    it('refuses a dish that does not exist', async () => {
        const error: unknown = await save('invented-dish').catch(
            (thrown: unknown) => thrown,
        );
        expect(readProblem(error)?.code).toBe(ProblemCode.NotFound);
    });

    it('gives a guest nothing', async () => {
        const response = await shop.ask('/store/shop/me/dishes');
        expect(response.status).toBe(401);
    });
});
