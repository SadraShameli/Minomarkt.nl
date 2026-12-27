import { container } from '@medusajs/framework';
import { defineSearchIndex } from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';
import { LOCALES } from '@minomarkt/shared/values/locale';

import {
    fillList,
    followDishes,
    LIST_FIELDS,
} from '~/workflows/search/fill-list';
import { algoliaOptionsFor } from '~/workflows/search/index-settings';
import { SITE_LISTS } from '~/workflows/search/search-lists';

export default LOCALES.map((language) =>
    defineSearchIndex({
        name: SITE_LISTS[language],
        entity: 'product',
        provider: 'algolia',
        fields: LIST_FIELDS,
        settings: {
            provider_options: { algolia: algoliaOptionsFor(language) },
        },
        events: [ShopEvent.DishChanged],
        consume: (event) => followDishes(container, event, language),
        seed: (context) => fillList(container, SITE_LISTS[language], context),
    }),
);
