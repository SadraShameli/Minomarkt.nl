import type { Locale } from '@minomarkt/shared/values/locale';
import { queryOptions } from '@tanstack/react-query';

import { askSite } from '~/lib/query/ask-site';
import { queryKeys } from '~/lib/query/query-keys';
import { apiRoutes } from '~/lib/routes';

export function dishList(locale: Locale) {
    return queryOptions({
        networkMode: 'always',
        queryFn: async ({ signal }) => {
            const { DishList } = await import('./dish-list');
            return askSite(apiRoutes.dishList, DishList, signal);
        },
        queryKey: queryKeys.dishList(locale),
    });
}
