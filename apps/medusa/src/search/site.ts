import { container } from '@medusajs/framework';
import { defineSearchIndex } from '@medusajs/framework/utils';

import {
    fillList,
    LIST_FIELDS,
    SearchList,
} from '../workflows/search/fill-list.ts';
import { ALGOLIA_OPTIONS } from '../workflows/search/index-settings.ts';

export default defineSearchIndex({
    name: SearchList.Site,
    entity: 'product',
    provider: 'algolia',
    fields: LIST_FIELDS,
    settings: { provider_options: { algolia: ALGOLIA_OPTIONS } },
    seed: (context) => fillList(container, SearchList.Site, context),
});
