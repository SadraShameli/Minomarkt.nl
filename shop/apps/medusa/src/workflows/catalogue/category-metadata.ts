import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

export type CategoryMetadata = Readonly<Record<string, unknown>>;

export function mergedMetadata(
    before: CategoryMetadata | null,
    change: CategoryMetadata,
): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries({ ...before, ...change }).filter(
            ([, value]) => value !== null,
        ),
    );
}

export async function changeCategoryMetadata(
    scope: MedusaContainer,
    categoryId: string,
    change: CategoryMetadata,
): Promise<CategoryMetadata | null> {
    const products = scope.resolve(Modules.PRODUCT);
    const { metadata: stored } = await products.retrieveProductCategory(
        categoryId,
        {
            select: ['id', 'metadata'],
        },
    );
    const before = stored ?? null;
    await products.updateProductCategories(categoryId, {
        metadata: mergedMetadata(before, change),
    });
    return before;
}
