import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { compareProducts } from '~/workflows/google/compare-products';

const listener = listen(
    ShopEvent.DishChanged,
    'merchant/dish-changed',
    async ({ content: { dishIds }, scope }) => {
        if (dishIds.length > 0) {
            await compareProducts(scope, { dishIds: [...new Set(dishIds)] });
        }
    },
);

export default listener;
export const config = listener.config;
