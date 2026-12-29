import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { defineJob } from '~/lib/jobs/run-job';
import { underCatalogueLock } from '~/lib/locks';
import { keepPrices } from '~/workflows/catalogue/write-price-change';

async function compareAll(scope: MedusaContainer): Promise<void> {
    const variants = await scope
        .resolve(Modules.PRODUCT)
        .listProductVariants({}, { select: ['id'], take: null });
    await keepPrices(
        scope,
        variants.map(({ id }) => id),
    );
}

export function comparePrices(scope: MedusaContainer): Promise<void> {
    return underCatalogueLock(scope, () => compareAll(scope));
}

const checkPrices = defineJob({
    name: 'check-prices',
    times: '0 * * * *',
    work: comparePrices,
});

export default checkPrices;

export const config = checkPrices.config;
