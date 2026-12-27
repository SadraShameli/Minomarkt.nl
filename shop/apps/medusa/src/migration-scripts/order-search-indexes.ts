import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { ORDER_SEARCH_INDEXES } from '../workflows/staff-orders/read/order-search.ts';

export default async function makeOrderSearchIndexes({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    const database = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    for (const statement of ORDER_SEARCH_INDEXES) {
        await database.raw(statement);
    }
}
