import type { MedusaContainer } from '@medusajs/framework/types';
import type {
    ItemsNow,
    ItemsNowQuestion,
} from '@minomarkt/shared/shapes/catalogue';

import { readPresent } from './read-present';

export async function readItemsNow(
    scope: MedusaContainer,
    { ids }: ItemsNowQuestion,
): Promise<ItemsNow> {
    const { items } = await readPresent(scope);
    const isAsked = ({ id }: { readonly id: string }): boolean =>
        ids.includes(id);
    return {
        dishes: items.dishes.filter(isAsked),
        packages: items.packages.filter(isAsked),
    };
}
