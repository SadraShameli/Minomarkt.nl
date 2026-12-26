import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

import { defineJob } from '../lib/jobs/run-job.ts';
import { keepPrices } from '../workflows/catalogue/write-price-change.ts';

const VARIANTS_AT_ONCE = 200;

const StoredVariants = z.array(z.object({ id: z.string() }));

export async function comparePrices(scope: MedusaContainer): Promise<void> {
    const query = scope.resolve(ContainerRegistrationKeys.QUERY);
    let skip = 0;
    let found = VARIANTS_AT_ONCE;
    while (found === VARIANTS_AT_ONCE) {
        const { data } = await query.graph({
            entity: 'variant',
            fields: ['id'],
            pagination: {
                order: { id: 'ASC' },
                skip,
                take: VARIANTS_AT_ONCE,
            },
        });
        const variantIds = StoredVariants.parse(data).map(({ id }) => id);
        await keepPrices(scope, variantIds);
        found = variantIds.length;
        skip += found;
    }
}

const checkPrices = defineJob({
    name: 'check-prices',
    times: '0 * * * *',
    work: comparePrices,
});

export default checkPrices;

export const config = checkPrices.config;
