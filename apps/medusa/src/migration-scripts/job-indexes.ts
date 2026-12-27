import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import { HELD_CHOICES_INDEX } from '~/workflows/catalogue/check-choice-stock';
import {
    UNFINISHED_ORDERS_INDEX,
    UNFINISHED_ORDERS_STATISTIC,
} from '~/workflows/place/unfinished-orders';

export default async function makeJobIndexes({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    const database = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    await database.raw(UNFINISHED_ORDERS_INDEX);
    await database.raw(UNFINISHED_ORDERS_STATISTIC);
    await database.raw(HELD_CHOICES_INDEX);
}
