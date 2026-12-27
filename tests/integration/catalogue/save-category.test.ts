import { randomUUID } from 'node:crypto';

import type { ProductCategoryDTO } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import {
    createProductCategoriesWorkflow,
    updateProductCategoriesWorkflow,
} from '@medusajs/medusa/core-flows';
import { changeCategoryMetadata } from '@minomarkt/medusa/src/workflows/catalogue/category-metadata';
import { readVersions } from '@minomarkt/medusa/src/workflows/catalogue/read-version';
import { readCategory } from '@minomarkt/medusa/src/workflows/catalogue/read/read-category';
import { saveCategory } from '@minomarkt/medusa/src/workflows/catalogue/save-category';
import type { CategoryInput } from '@minomarkt/medusa/src/workflows/catalogue/schemas';
import { readDishContent } from '@minomarkt/medusa/src/workflows/catalogue/write-version';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    CategoryKind,
    CategoryPlace,
} from '@minomarkt/shared/values/catalogue';
import { Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';
import {
    actOf,
    makeCategory,
    makeOwner,
    makeProduct,
    problemOf,
    signIn,
} from './catalogue.ts';

const FILLED: CategoryInput = {
    hidden_places: [CategoryPlace.Header],
    home_name: 'Pizza',
    home_position: 2,
    kind: CategoryKind.Pizza,
    photo: { address: '/api/media/file/verzonnen.webp', photo_id: '7' },
    search_description: 'Een verzonnen omschrijving.',
    search_title: 'Verzonnen titel',
};

let shop: StartedShop;
let owner: StaffPerson;

async function save(
    categoryId: string,
    category: CategoryInput,
    seen?: string,
): Promise<readonly string[]> {
    const state = seen ?? (await readCategory(shop.scope, categoryId)).state;
    const { result } = await saveCategory(shop.scope).run({
        input: { ...actOf(owner), category, categoryId, state },
    });
    return result.fields;
}

function storedCategory(id: string): Promise<ProductCategoryDTO> {
    return shop.scope.resolve(Modules.PRODUCT).retrieveProductCategory(id);
}

async function create(rank?: number, parentId?: string): Promise<string> {
    const { result } = await createProductCategoriesWorkflow(shop.scope).run({
        input: {
            product_categories: [
                {
                    is_active: true,
                    name: `Verzonnen ${randomUUID()}`,
                    parent_category_id: parentId,
                    rank,
                },
            ],
        },
    });
    const [category] = result;
    if (!category) {
        throw new Error('The category was not made.');
    }
    return category.id;
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
});

afterAll(async () => {
    await shop.stop();
});

describe('saving a category', () => {
    it('keeps every field, and what others wrote', async () => {
        const id = await makeCategory(shop.scope);
        await changeCategoryMetadata(shop.scope, id, {
            written_by_another: 'verzonnen',
        });
        expect(await save(id, FILLED)).toHaveLength(7);
        expect((await readCategory(shop.scope, id)).category).toEqual(FILLED);
        expect((await storedCategory(id)).metadata).toMatchObject({
            photo_address: '/api/media/file/verzonnen.webp',
            photo_id: '7',
            written_by_another: 'verzonnen',
        });
        expect(await save(id, FILLED)).toEqual([]);
    });

    it('refuses when somebody else was first', async () => {
        const id = await makeCategory(shop.scope);
        const { state } = await readCategory(shop.scope, id);
        await save(id, FILLED);
        const problem = await problemOf(
            save(id, { ...FILLED, home_position: 3 }, state),
        );
        expect(problem).toMatchObject({ code: ProblemCode.ChangedMeanwhile });
    });
});

describe("a category in Medusa's own screen", () => {
    it('loses its short name with a new name, and nothing else', async () => {
        const id = await makeCategory(shop.scope);
        await save(id, FILLED);
        await updateProductCategoriesWorkflow(shop.scope).run({
            input: {
                selector: { id },
                update: { name: `Nieuw ${randomUUID()}` },
            },
        });
        expect((await readCategory(shop.scope, id)).category).toEqual({
            ...FILLED,
            home_name: null,
        });
    });

    it('stands at the end when it is new, also under another one', async () => {
        const [first, last] = [await create(), await create()];
        const ranks = [await storedCategory(first), await storedCategory(last)];
        expect(ranks[1]?.rank).toBe((ranks[0]?.rank ?? 0) + 1);

        const parentId = await create();
        const children = [
            await create(0, parentId),
            await create(0, parentId),
            await create(0, parentId),
        ];
        const placed = await Promise.all(children.map(storedCategory));
        expect(placed.map(({ rank }) => rank)).toEqual([0, 1, 2]);
    });
});

describe('the dishes on the page of a category', () => {
    const PUBLISHED = { status: ProductStatus.PUBLISHED };

    async function set(id: string, body: object) {
        const asOwner = await signIn(shop, Role.Owner);
        return asOwner(
            'POST',
            `/admin/product-categories/${id}/products`,
            body,
        );
    }

    async function versionsOf(productId: string): Promise<number> {
        return (await readVersions(shop.scope, productId)).length;
    }

    it('are added with one version each, also when sent twice', async () => {
        const id = await makeCategory(shop.scope);
        const { productId } = await makeProduct(shop.scope, 9);
        const before = await versionsOf(productId);
        const body = { add: [productId, productId] };
        expect((await set(id, body)).status).toBe(200);
        expect((await set(id, body)).status).toBe(200);
        const content = await readDishContent(shop.scope, productId);
        expect(content.category_ids).toEqual([id]);
        expect(await versionsOf(productId)).toBe(before + 1);
    });

    it('keep their last category while they are on the site', async () => {
        const [id, other] = [
            await makeCategory(shop.scope),
            await makeCategory(shop.scope),
        ];
        const one = await makeProduct(shop.scope, 9, PUBLISHED);
        const two = await makeProduct(shop.scope, 9, PUBLISHED);
        const both = [one.productId, two.productId];
        await set(id, { add: both });
        await set(other, { add: [one.productId] });

        const refused = await set(id, { remove: both });
        expect(refused).toMatchObject({
            answer: {
                message: expect.stringContaining('een categorie') as unknown,
            },
            status: 400,
        });
        const kept = await readDishContent(shop.scope, one.productId);
        expect(kept.category_ids).toEqual([id, other].toSorted());

        const { status } = await set(id, { remove: [one.productId] });
        expect(status).toBe(200);
        const left = await readDishContent(shop.scope, one.productId);
        expect(left.category_ids).toEqual([other]);
    });
});
