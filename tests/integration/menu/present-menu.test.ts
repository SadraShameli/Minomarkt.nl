import {
    ContainerRegistrationKeys,
    Modules,
    PriceListStatus,
    ProductStatus,
} from '@medusajs/framework/utils';
import {
    createInventoryLevelsWorkflow,
    createPriceListsWorkflow,
    createProductsWorkflow,
} from '@medusajs/medusa/core-flows';
import { DISH_MODULE } from '@minomarkt/medusa/src/modules/dish/index';
import type { DishService } from '@minomarkt/medusa/src/modules/dish/service';
import { TABLES_OF_NOW } from '@minomarkt/medusa/src/workflows/menu/menu-version';
import { assembleNow } from '@minomarkt/medusa/src/workflows/menu/read-catalogue';
import { readMenuNow } from '@minomarkt/medusa/src/workflows/menu/read-menu-now';
import {
    readStoredNow,
    readStoredPackages,
} from '@minomarkt/medusa/src/workflows/menu/stored-catalogue';
import { type DishCardNow, MenuNow } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { SQL } from 'bun';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { makeGroup } from '../catalogue/catalogue.ts';
import { type StartedShop, startShop } from '../start.ts';

const READ_TABLE = /(?:from|join)\s+"(?:public"\.")?([a-z_]+)"/g;
const Asked = z.object({ sql: z.string() });
const WAIT_MS = 1500;

let shop: StartedShop;
let other: SQL;
let third: SQL;
let dishId: string;
let variantId: string;

async function dishNow(): Promise<DishCardNow | undefined> {
    const { dishes } = await readMenuNow(shop.scope);
    return dishes.find(({ id }) => id === dishId);
}

async function readUnkept(): Promise<MenuNow> {
    const now = new Date();
    const [stored, contents] = await Promise.all([
        readStoredNow(shop.scope, now),
        readStoredPackages(shop.scope),
    ]);
    return MenuNow.parse(assembleNow({ ...stored, ...contents }, now));
}

async function isKeptAfter(work: () => Promise<void>): Promise<boolean> {
    const first = await readMenuNow(shop.scope);
    await work();
    return (await readMenuNow(shop.scope)) === first;
}

beforeAll(async () => {
    shop = await startShop();
    const address = shop.settings.MEDUSA_DATABASE_URL;
    if (address === undefined) {
        throw new Error('The test shop has no database.');
    }
    other = new SQL(address, { max: 1 });
    third = new SQL(address, { max: 1 });
    const { result } = await createProductsWorkflow(shop.scope).run({
        input: {
            products: [
                {
                    handle: 'proef-soep',
                    options: [{ title: 'Soort', values: ['Gewoon'] }],
                    status: ProductStatus.PUBLISHED,
                    title: 'Verzonnen soep',
                    variants: [
                        {
                            manage_inventory: true,
                            options: { Soort: 'Gewoon' },
                            prices: [{ amount: 9.5, currency_code: 'eur' }],
                            title: 'Gewoon',
                        },
                    ],
                },
            ],
        },
    });
    const [product] = result;
    const variant = product?.variants[0];
    const [place] = await shop.scope
        .resolve(Modules.STOCK_LOCATION)
        .listStockLocations({}, { take: 1 });
    const [link]: { inventory_item_id: string }[] = await other`
        select inventory_item_id from product_variant_inventory_item
        where variant_id = ${variant?.id ?? ''}
    `;
    if (!product || !variant || !place || !link) {
        throw new Error('The dish with stock was not made.');
    }
    dishId = product.id;
    variantId = variant.id;
    await makeGroup(shop.scope, [1]);
    await createInventoryLevelsWorkflow(shop.scope).run({
        input: {
            inventory_levels: [
                {
                    inventory_item_id: link.inventory_item_id,
                    location_id: place.id,
                    stocked_quantity: 5,
                },
            ],
        },
    });
    await createPriceListsWorkflow(shop.scope).run({
        input: {
            price_lists_data: [
                {
                    description: 'Verzonnen',
                    prices: [
                        {
                            amount: 8,
                            currency_code: 'eur',
                            variant_id: variantId,
                        },
                    ],
                    status: PriceListStatus.ACTIVE,
                    title: 'Verzonnen',
                },
            ],
        },
    });
});

afterAll(async () => {
    await Promise.all([other.close(), third.close()]);
    await shop.stop();
});

describe('the menu of now', () => {
    it('watches every table that a reading touches', async () => {
        const database = shop.scope.resolve(
            ContainerRegistrationKeys.PG_CONNECTION,
        );
        const touched = new Set<string>();
        const note = (asked: unknown): void => {
            for (const [, table] of Asked.parse(asked).sql.matchAll(
                READ_TABLE,
            )) {
                touched.add(table ?? '');
            }
        };
        database.on('query', note);
        await readUnkept();
        database.off('query', note);
        expect(touched).toContain('inventory_level');
        expect(touched).toContain('price_change');
        expect([...touched].toSorted()).toEqual([...TABLES_OF_NOW]);
    });

    it('is the same answer while nothing changes', async () => {
        await expect
            .poll(() =>
                isKeptAfter(async () => {
                    await other`update region set updated_at = now()`;
                }),
            )
            .toBe(true);
        expect(await readMenuNow(shop.scope)).toEqual(await readUnkept());
    });

    it('shows a price that raw SQL changed', async () => {
        await other`
            update price set amount = 7.5,
                raw_amount = '{"value":"7.5","precision":20}'
            where price_list_id is not null
        `;
        expect((await dishNow())?.offer?.priceCents).toBe(750);
    });

    it('shows a price that is gone for good', async () => {
        await other`delete from price where price_list_id is not null`;
        expect((await dishNow())?.offer).toBeNull();
    });

    it('shows a change that Medusa made', async () => {
        const dishes = shop.scope.resolve<DishService>(DISH_MODULE);
        const switchTo = (available: boolean) =>
            dishes.updateDishDetails({
                data: { available },
                selector: { product_id: dishId },
            });
        await switchTo(false);
        expect((await dishNow())?.availability).toBe(DishAvailability.SoldOut);
        await switchTo(true);
        expect((await dishNow())?.availability).toBe(
            DishAvailability.Available,
        );
    });

    it('shows a change that began earlier and was saved later', async () => {
        const slow = await other.reserve();
        await slow`begin`;
        await slow`
            update dish_details set available = false, updated_at = now()
            where product_id = ${dishId}
        `;
        await third`
            update inventory_level set stocked_quantity = 2,
                raw_stocked_quantity = '{"value":"2","precision":20}',
                updated_at = now()
        `;
        expect(await dishNow()).toMatchObject({
            availability: DishAvailability.Available,
            stock: 2,
        });
        await slow`commit`;
        await slow.release();
        expect((await dishNow())?.availability).toBe(DishAvailability.SoldOut);
    });

    it('keeps its answer when a change is taken back', async () => {
        await expect
            .poll(() =>
                isKeptAfter(async () => {
                    const undone = await other.reserve();
                    await undone`begin`;
                    await undone`delete from product_variant_price_set`;
                    await undone`rollback`;
                    await undone.release();
                }),
            )
            .toBe(true);
    });

    it('turns a dish on again by the clock alone', async () => {
        await other`
            update dish_details
            set available = false,
                off_until = ${new Date(Date.now() + WAIT_MS)}
            where product_id = ${dishId}
        `;
        expect((await dishNow())?.availability).toBe(DishAvailability.SoldOut);
        await expect
            .poll(async () => (await dishNow())?.availability, {
                timeout: 2 * WAIT_MS,
            })
            .toBe(DishAvailability.Available);
    });

    it('leaves out a dish that is taken off', async () => {
        await other`
            update product set status = 'draft' where id = ${dishId}
        `;
        expect(await dishNow()).toBeUndefined();
    });
});
