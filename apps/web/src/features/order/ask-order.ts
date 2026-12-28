import type { Id } from '@minomarkt/shared/shapes/basics';

import { ORDER_KEY } from '~/lib/page-person';
import { type Asking, askOwn } from '~/lib/query/ask-own';
import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

import type { AskedOrder } from './order-address';
import { ShownOrder } from './shown-order';

export function askOrder(
    { key, number }: AskedOrder,
    owner: Id | null,
    asking: Asking,
): Promise<ShownOrder> {
    if (key === null && owner !== null) {
        return askOwn(
            owner,
            apiRoutes.account.order(number),
            ShownOrder,
            asking,
        );
    }
    return askSite(
        apiRoutes.order(number),
        ShownOrder,
        asking.signal,
        key === null ? {} : { [ORDER_KEY]: key },
    );
}
