import { queryOptions } from '@tanstack/react-query';

import type { Locale } from '@minomarkt/shared/values/locale';

import { queryKeys } from '~/lib/query/query-keys';

import type { FoundIdsQuestion } from './found-ids';

export function foundIds(
    { group, word }: FoundIdsQuestion,
    locale: Locale,
) {
    return queryOptions({
        networkMode: 'always',
        queryFn: async ({ signal }) => {
            const { askFoundIds } = await import('./found-ids');
            return askFoundIds({ group, word }, signal);
        },
        queryKey: queryKeys.foundIds(word, group, locale),
    });
}
