import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { compareProducts } from '../../workflows/google/compare-products.ts';

const listener = listen(
    ShopEvent.DishChanged,
    'merchant/dish-changed',
    async ({ content: { dishIds }, scope }) => {
        if (dishIds.length > 0) {
            await compareProducts(scope, { dishIds: [...new Set(dishIds)] });
        }
    },
    { foundBy: FinderJob.GoogleMenu },
);

export default listener;
export const config = listener.config;
