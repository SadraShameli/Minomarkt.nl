import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { type QueryKey, queryOptions } from '@tanstack/react-query';

import { queryKeys } from '~/lib/query/query-keys';

import type { AskedOrder } from './order-address';
import type { ShownOrder } from './shown-order';

const NOBODY = '';

export function orderKey(
    { key, number }: AskedOrder,
    owner: Id | null,
    locale: Locale,
): QueryKey {
    return key === null
        ? queryKeys.order(owner ?? NOBODY, number, locale)
        : queryKeys.orderWithKey(number, locale);
}

export function shownOrder(
    order: AskedOrder,
    owner: Id | null,
    locale: Locale,
) {
    return queryOptions<ShownOrder>({
        queryFn: async (asking) => {
            const { askOrder } = await import('./ask-order');
            return askOrder(order, owner, asking);
        },
        queryKey: orderKey(order, owner, locale),
    });
}
