import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { type QueryKey, queryOptions } from '@tanstack/react-query';

import type { OnDemand } from '~/lib/on-demand';
import { queryKeys } from '~/lib/query/query-keys';

import type { askOrder as AskOrder } from './ask-order';
import type { AskedOrder } from './order-address';
import type { ShownOrder } from './shown-order';

const NOBODY = '';

export function orderKey(
    { accessId, key, number }: AskedOrder,
    owner: Id | null,
    locale: Locale,
): QueryKey {
    return key === null
        ? queryKeys.order(owner ?? NOBODY, number, locale)
        : [...queryKeys.orderWithKey(number, locale), accessId ?? NOBODY];
}

interface AskingPart {
    readonly askOrder: typeof AskOrder;
}

export function shownOrder(
    late: OnDemand<AskingPart>,
    order: AskedOrder,
    owner: Id | null,
    locale: Locale,
) {
    return queryOptions<ShownOrder>({
        queryFn: async (asking) => {
            const { askOrder } = await late.load();
            return askOrder(order, owner, asking);
        },
        queryKey: orderKey(order, owner, locale),
    });
}
