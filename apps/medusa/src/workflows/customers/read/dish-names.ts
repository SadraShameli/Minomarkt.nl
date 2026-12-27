import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

export async function readDishNames(
    scope: MedusaContainer,
    dishIds: readonly string[],
    withDeleted = false,
): Promise<ReadonlyMap<string, string>> {
    const dishes = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: [...new Set(dishIds)] },
            { select: ['id', 'title'], take: null, withDeleted },
        );
    return new Map(dishes.map(({ id, title }) => [id, title]));
}
