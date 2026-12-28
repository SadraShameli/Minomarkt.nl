import { Modules } from '@medusajs/framework/utils';
import {
    deleteProductsWorkflow,
    updateProductsWorkflow,
} from '@medusajs/medusa/core-flows';
import { PACKAGES_MODULE } from '@minomarkt/medusa/src/modules/packages/index';
import type { PackagesService } from '@minomarkt/medusa/src/modules/packages/service';
import listener from '@minomarkt/medusa/src/subscribers/catalogue/changed';
import { dishesWithVariants } from '@minomarkt/medusa/src/workflows/catalogue/affected-dishes';
import { SHOP_EVENT_CONTENT, ShopEvent } from '@minomarkt/shared/events';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    choicesOf,
    type MadeProduct,
    makeCategory,
    makeGroup,
    makeProduct,
} from './catalogue.ts';

let shop: StartedShop;
let dish: MadeProduct;
let packageId: string;

async function hear(name: string, id: string) {
    const emit = vi
        .spyOn(shop.scope.resolve(Modules.EVENT_BUS), 'emit')
        .mockResolvedValue();
    try {
        await listener({
            container: shop.scope,
            event: { data: { id }, name },
            pluginOptions: {},
        });
        return emit.mock.calls.map(([message]) => {
            const { data } = [message].flat()[0] ?? {};
            return SHOP_EVENT_CONTENT[ShopEvent.DishChanged].parse(data);
        });
    } finally {
        emit.mockRestore();
    }
}

function changed(categoryIds: readonly string[] = []) {
    return [
        { categoryIds, dishIds: [dish.productId], packageIds: [packageId] },
    ];
}

beforeAll(async () => {
    shop = await startShop();
    dish = await makeProduct(shop.scope, 9);
    const pack = await makeProduct(shop.scope, 1);
    packageId = pack.productId;
    await shop.scope
        .resolve<PackagesService>(PACKAGES_MODULE)
        .createPackageItems({
            package_id: packageId,
            product_id: dish.productId,
        });
});

afterAll(async () => {
    await shop.stop();
});

it('names a dish and its packages', async () => {
    expect(await hear('product.updated', dish.productId)).toEqual(changed());
});

it('names the dishes that have a changed choice', async () => {
    const group = await makeGroup(shop.scope, [1]);
    await choicesOf(shop.scope).createDishChoiceGroups({
        group_id: group.groupId,
        product_id: dish.productId,
    });
    const [choice] = await choicesOf(shop.scope).listChoices({
        id: [...group.choiceIds],
    });
    expect(
        await dishesWithVariants(shop.scope, [choice?.variant_id ?? '']),
    ).toContain(dish.productId);
});

it('names the dishes of a category', async () => {
    const categoryId = await makeCategory(shop.scope);
    await updateProductsWorkflow(shop.scope).run({
        input: {
            selector: { id: dish.productId },
            update: { category_ids: [categoryId] },
        },
    });
    expect(await hear('product-category.updated', categoryId)).toEqual(
        changed([categoryId]),
    );
});

it('still names a deleted dish, and never a hidden product', async () => {
    const gone = await makeProduct(shop.scope, 3);
    await deleteProductsWorkflow(shop.scope).run({
        input: { ids: [gone.productId] },
    });
    expect(await hear('product.deleted', gone.productId)).toMatchObject([
        { dishIds: [gone.productId] },
    ]);
    const [hidden] = await shop.scope
        .resolve(Modules.PRODUCT)
        .listProducts({ handle: 'keuzes' });
    expect(await hear('product.updated', hidden?.id ?? '')).toEqual([]);
});
