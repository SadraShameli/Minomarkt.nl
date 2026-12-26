import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { subDays } from 'date-fns';

import { inBatches, ROWS_AT_ONCE } from './batches.ts';

const DAYS_TO_GET_AN_OWNER = 1;

const OWNERS = [
    { addresses: 'order_address', owner: 'order' },
    { addresses: 'cart_address', owner: 'cart' },
] as const;

export async function removeLooseAddresses(
    scope: MedusaContainer,
    before: Date = subDays(new Date(), DAYS_TO_GET_AN_OWNER),
): Promise<number> {
    const database = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    let removed = 0;
    for (const { addresses, owner } of OWNERS) {
        const loose = () =>
            database(addresses)
                .select('id')
                .where('created_at', '<', before)
                .whereNotExists(
                    database(owner)
                        .select('id')
                        .whereRaw('?? in (??, ??)', [
                            `${addresses}.id`,
                            `${owner}.shipping_address_id`,
                            `${owner}.billing_address_id`,
                        ]),
                )
                .limit(ROWS_AT_ONCE);
        removed += await inBatches(
            async () => loose(),
            async (ids) => database(addresses).whereIn('id', ids).delete(),
        );
    }
    return removed;
}
