import { container } from '@medusajs/framework';
import { defineSearchIndex } from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';

import {
    fillList,
    followDishes,
    LIST_FIELDS,
    SearchList,
} from '../workflows/search/fill-list.ts';

export default defineSearchIndex({
    name: SearchList.Dishes,
    entity: 'product',
    provider: 'search-postgres',
    fields: LIST_FIELDS,
    events: [ShopEvent.DishChanged],
    consume: (event) => followDishes(container, event),
    seed: (context) => fillList(container, SearchList.Dishes, context),
});
