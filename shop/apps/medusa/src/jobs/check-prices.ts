import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { z } from 'zod';

import { doEach } from '../lib/do-each.ts';
import { defineJob } from '../lib/jobs/run-job.ts';
import { keepPrices } from '../workflows/catalogue/write-price-change.ts';

const VARIANTS_AT_ONCE = 200;

const StoredVariants = z.array(z.object({ id: z.string() }));

async function compareTogether(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<void> {
    try {
        await keepPrices(scope, variantIds);
    } catch {
        await doEach(variantIds, (id) => keepPrices(scope, [id]));
    }
}

export async function comparePrices(scope: MedusaContainer): Promise<void> {
    const query = scope.resolve(ContainerRegistrationKeys.QUERY);
    let skip = 0;
    let found = VARIANTS_AT_ONCE;
    const faults: unknown[] = [];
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
        try {
            await compareTogether(scope, variantIds);
        } catch (error) {
            faults.push(error);
        }
        found = variantIds.length;
        skip += found;
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every price was compared');
    }
}

const checkPrices = defineJob({
    name: 'check-prices',
    times: '0 * * * *',
    work: comparePrices,
});

export default checkPrices;

export const config = checkPrices.config;
