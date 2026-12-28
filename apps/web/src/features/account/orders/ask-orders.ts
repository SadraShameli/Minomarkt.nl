import type { Id } from '@minomarkt/shared/shapes/basics';

import { type Asking, askOwn } from '~/lib/query/ask-own';
import { apiRoutes } from '~/lib/routes';

import { ShownOrders } from './shown-orders';

export function askOrders(
    owner: Id,
    question: string,
    asking: Asking,
): Promise<ShownOrders> {
    return askOwn(
        owner,
        `${apiRoutes.account.orders}${question}`,
        ShownOrders,
        asking,
    );
}
