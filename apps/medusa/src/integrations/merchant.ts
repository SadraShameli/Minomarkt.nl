import { defineOutsideCopy } from '../lib/outside-copy.ts';
import { openMerchant } from '../workflows/google/merchant-center.ts';
import { readDishesForGoogle } from '../workflows/google/read-products.ts';
import { MERCHANT, syncProduct } from '../workflows/google/sync-product.ts';

export default defineOutsideCopy({
    service: MERCHANT,
    waits: [
        { minutes: 5 },
        { minutes: 10 },
        { minutes: 20 },
        { minutes: 40 },
        { hours: 1 },
    ],
    maximumAge: null,
    send: async (scope, dishId) => {
        const merchant = await openMerchant(scope);
        return (
            merchant &&
            syncProduct(
                scope,
                merchant,
                dishId,
                await readDishesForGoogle(scope),
            )
        );
    },
});
