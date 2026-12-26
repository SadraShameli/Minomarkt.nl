import { Modules } from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { followDishes, SearchList } from '../../workflows/search/fill-list.ts';

const NEVER_FILLED = 'pending';

const listener = listen(
    ShopEvent.DishChanged,
    'algolia/dish-changed',
    async ({ content, scope }) => {
        const search = scope.resolve(Modules.SEARCH);
        const filled = (await search.listIndexes())
            .filter(({ status }) => status !== NEVER_FILLED)
            .map(({ name }) => name);
        const changes =
            filled.length === 0
                ? []
                : await followDishes(scope, { data: content });
        for (const index of Object.values(SearchList)) {
            if (!filled.includes(index)) {
                continue;
            }
            for (const change of changes) {
                await (change.action === 'upsert'
                    ? search.upsertDocuments({
                          documents: change.documents,
                          index,
                      })
                    : search.deleteDocuments({
                          filters: change.filters,
                          index,
                      }));
            }
        }
    },
    { foundBy: FinderJob.OutsideCopies },
);

export default listener;
export const config = listener.config;
