import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';

import {
    CHANGED_CONTACTS_INDEX,
    CHANGED_CONTACTS_STATISTIC,
} from '~/workflows/orders/follow-contact';

export default async function makeContactIndexes({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    const database = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    await database.raw(CHANGED_CONTACTS_INDEX);
    await database.raw(CHANGED_CONTACTS_STATISTIC);
}
