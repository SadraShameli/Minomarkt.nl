import { randomUUID } from 'node:crypto';

import type { SubscriberArgs } from '@medusajs/framework';
import type { ProductCategoryDTO } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createProductCategoriesWorkflow,
    updateProductCategoriesWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { CategoryKind, CategoryPlace } from '@minomarkt/shared/values/catalogue';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import listener from '../../../apps/medusa/src/subscribers/catalogue/category-upkeep.ts';
import { changeCategoryMetadata } from '../../../apps/medusa/src/workflows/catalogue/category-metadata.ts';
import { readCategory } from '../../../apps/medusa/src/workflows/catalogue/read/read-category.ts';
import { saveCategory } from '../../../apps/medusa/src/workflows/catalogue/save-category.ts';
import type { CategoryInput } from '../../../apps/medusa/src/workflows/catalogue/schemas.ts';
import { type StartedShop, startShop } from '../start.ts';
import { actOf, makeCategory, makeOwner, problemOf } from './catalogue.ts';

const LONGEST_WAIT = { timeout: 10_000 } as const;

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

function hearCreated(id: string): Promise<void> {
    return listener({
        container: shop.scope,
        event: { data: { id }, name: 'product-category.created' },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

beforeAll(async () => {
    shop = await startShop();
    owner = await makeOwner(shop.scope);
});

afterAll(async () => {
    await shop?.stop();
});

describe('saving a category', () => {
    it('keeps every field, and what others wrote', async () => {
        const id = await makeCategory(shop.scope);
        await changeCategoryMetadata(shop.scope, id, {
            reported_address: 'verzonnen',
        });
        expect(await save(id, FILLED)).toHaveLength(7);
        expect((await readCategory(shop.scope, id)).category).toEqual(FILLED);
        expect((await storedCategory(id)).metadata).toMatchObject({
            photo_address: '/api/media/file/verzonnen.webp',
            photo_id: '7',
            reported_address: 'verzonnen',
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

describe('the upkeep of categories', () => {
    it('empties the short name after a new name in the screen of Medusa', async () => {
        const id = await makeCategory(shop.scope);
        await save(id, FILLED);
        await updateProductCategoriesWorkflow(shop.scope).run({
            input: {
                selector: { id },
                update: { name: `Nieuw ${randomUUID()}` },
            },
        });
        await vi.waitFor(async () => {
            const { metadata } = await storedCategory(id);
            expect(metadata).not.toHaveProperty('home_name');
            expect(metadata).toMatchObject({ kind: CategoryKind.Pizza });
        }, LONGEST_WAIT);
    });

    it('keeps the short name when only the text changes', async () => {
        const id = await makeCategory(shop.scope);
        await save(id, FILLED);
        await updateProductCategoriesWorkflow(shop.scope).run({
            input: { selector: { id }, update: { description: 'Nieuw' } },
        });
        await hearCreated(id);
        expect((await readCategory(shop.scope, id)).category.home_name).toBe(
            FILLED.home_name,
        );
    });

    it('puts a new category at the end, also under another one', async () => {
        const [first, last] = [await create(), await create()];
        const ranks = [await storedCategory(first), await storedCategory(last)];
        expect(ranks[1]?.rank).toBe((ranks[0]?.rank ?? 0) + 1);

        const parentId = await create();
        const child = await create(0, parentId);
        const newChild = await create(0, parentId);
        await hearCreated(newChild);
        await vi.waitFor(async () => {
            expect((await storedCategory(child)).rank).toBe(0);
            expect((await storedCategory(newChild)).rank).toBe(1);
        }, LONGEST_WAIT);
    });
});
