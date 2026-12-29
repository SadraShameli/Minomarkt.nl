import type { Id } from '@minomarkt/shared/shapes/basics';

import { ORDER_KEY } from '~/lib/page-person';
import { type Asking, askOwn } from '~/lib/query/ask-own';
import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';
import type { OrderAccess } from '~/server/shop';

import { AgainItems } from './again-shape';

export function askAgainItems(
    { key, number }: OrderAccess,
    owner: Id | null,
    asking: Asking,
): Promise<AgainItems> {
    const address = apiRoutes.orderAgain(number);
    const headers = key === null ? {} : { [ORDER_KEY]: key };
    return owner === null
        ? askSite(address, AgainItems, asking.signal, headers)
        : askOwn(owner, address, AgainItems, asking, headers);
}
