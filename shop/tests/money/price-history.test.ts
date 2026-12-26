import {
    createProductsWorkflow,
    createProductVariantsWorkflow,
    updateProductsWorkflow,
    updateProductVariantsWorkflow,
} from '@medusajs/medusa/core-flows';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { comparePrices } from '../../apps/medusa/src/jobs/check-prices.ts';
import { DISH_MODULE } from '../../apps/medusa/src/modules/dish/index.ts';
import type { DishService } from '../../apps/medusa/src/modules/dish/service.ts';
import { startShop } from '../integration/start.ts';
import type { StartedShop } from '../integration/start.ts';

let shop: StartedShop;

function eur(amount: number) {
    return [{ amount, currency_code: 'eur' }];
}

async function readHistory(variantId: string): Promise<number[]> {
    const rows = await shop.scope
        .resolve<DishService>(DISH_MODULE)
        .listPriceChanges(
            { variant_id: variantId },
            { order: { created_at: 'ASC' } },
        );
    return rows.map(({ price_cents }) => price_cents);
}

async function readVersions(productId: string): Promise<number[]> {
    const rows = await shop.scope
        .resolve<DishService>(DISH_MODULE)
        .listCatalogueVersions(
            { product_id: productId },
            { order: { number: 'ASC' } },
        );
    return rows.map(({ number }) => number);
}

async function makeDish(handle: string) {
    const { result } = await createProductsWorkflow(shop.scope).run({
        input: {
            products: [
                {
                    title: 'Invented dish',
                    handle,
                    options: [{ title: 'Soort', values: ['Gewoon', 'Groot'] }],
                    variants: [
                        {
                            title: 'Gewoon',
                            options: { Soort: 'Gewoon' },
                            manage_inventory: false,
                            prices: eur(9.5),
                        },
                    ],
                },
            ],
        },
    });
    const [product] = result;
    const variant = product?.variants[0];
    if (!product || !variant) {
        throw new Error('The dish was not made.');
    }
    return { productId: product.id, variantId: variant.id };
}

beforeAll(async () => {
    shop = await startShop();
});

afterAll(async () => {
    await shop.stop();
});

describe('the price history', () => {
    it('has one row per change, whichever screen made it', async () => {
        const { productId, variantId } = await makeDish('invented-dish');
        expect(await readHistory(variantId)).toEqual([950]);

        await updateProductVariantsWorkflow(shop.scope).run({
            input: {
                product_variants: [{ id: variantId, prices: eur(10) }],
            },
        });
        expect(await readHistory(variantId)).toEqual([950, 1000]);

        await updateProductsWorkflow(shop.scope).run({
            input: {
                products: [
                    {
                        id: productId,
                        variants: [{ id: variantId, prices: eur(10.5) }],
                    },
                ],
            },
        });
        expect(await readHistory(variantId)).toEqual([950, 1000, 1050]);

        await updateProductsWorkflow(shop.scope).run({
            input: { products: [{ id: productId, title: 'Other name' }] },
        });
        await comparePrices(shop.scope);
        expect(await readHistory(variantId)).toEqual([950, 1000, 1050]);
        expect(await readVersions(productId)).toEqual([1, 2, 3]);
    });

    it('has a row for a variant that is added later', async () => {
        const { productId } = await makeDish('second-dish');
        const { result } = await createProductVariantsWorkflow(
            shop.scope,
        ).run({
            input: {
                product_variants: [
                    {
                        product_id: productId,
                        title: 'Groot',
                        options: { Soort: 'Groot' },
                        manage_inventory: false,
                        prices: eur(12),
                    },
                ],
            },
        });
        const id = result[0]?.id;
        expect(id && (await readHistory(id))).toEqual([1200]);
    });
});
