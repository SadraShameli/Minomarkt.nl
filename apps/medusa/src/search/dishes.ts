import { container } from '@medusajs/framework';
import { defineSearchIndex } from '@medusajs/framework/utils';

import {
    fillList,
    LIST_FIELDS,
    SearchList,
} from '../workflows/search/fill-list.ts';

export default defineSearchIndex({
    name: SearchList.Dishes,
    entity: 'product',
    provider: 'search-postgres',
    fields: LIST_FIELDS,
    seed: (context) => fillList(container, SearchList.Dishes, context),
});
