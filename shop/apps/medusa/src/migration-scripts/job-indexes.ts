import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { UNFINISHED_ORDERS_INDEX } from '~/workflows/place/unfinished-orders';

export default async function makeJobIndexes({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    await container
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(UNFINISHED_ORDERS_INDEX);
}
