import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { SEARCH_INDEXES } from '../workflows/customers/read/person-rows.ts';

export default async function makeSearchIndexes({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    const database = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    for (const statement of SEARCH_INDEXES) {
        await database.raw(statement);
    }
}
