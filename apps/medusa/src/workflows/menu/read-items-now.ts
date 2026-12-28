import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ItemsNow,
    type ItemsNowQuestion,
} from '@minomarkt/shared/shapes/catalogue';

import { assembleNow } from './read-catalogue';
import { readStoredNow, readStoredPackages } from './stored-catalogue';

export async function readItemsNow(
    scope: MedusaContainer,
    { ids }: ItemsNowQuestion,
): Promise<ItemsNow> {
    const contents = await readStoredPackages(scope, ids);
    const now = new Date();
    const stored = await readStoredNow(scope, now, [
        ...new Set([
            ...ids,
            ...contents.packageItems.map(({ product_id }) => product_id),
        ]),
    ]);
    const { dishes, packages } = assembleNow({ ...stored, ...contents }, now);
    const isAsked = ({ id }: { readonly id: string }): boolean =>
        ids.includes(id);
    return ItemsNow.parse({
        dishes: dishes.filter(isAsked),
        packages: packages.filter(isAsked),
    });
}
