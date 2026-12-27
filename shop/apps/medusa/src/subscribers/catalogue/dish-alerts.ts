import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '~/lib/listen';
import { checkDishes } from '~/workflows/catalogue/check-dish';

const listener = listen(
    ShopEvent.DishChanged,
    'catalogue/dish-alerts',
    async ({ content: { dishIds }, scope }) => {
        await checkDishes(scope, dishIds);
    },
    { foundBy: FinderJob.Offers },
);

export default listener;

export const config = listener.config;
