import type { Locale } from '@minomarkt/shared/values/locale';
import { queryOptions } from '@tanstack/react-query';

import { queryKeys } from '~/lib/query/query-keys';

export function searchResults(
    word: string,
    locale: Locale,
    loadCards: () => Promise<unknown>,
) {
    return queryOptions({
        networkMode: 'always',
        queryFn: async ({ signal }) => {
            const cards = loadCards();
            const { askSearchResults } = await import('./search-results');
            const results = await askSearchResults(word, signal);
            await cards;
            return results;
        },
        queryKey: queryKeys.searchResults(word, locale),
        staleTime: Infinity,
    });
}
