import type { Id } from '@minomarkt/shared/shapes/basics';

import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';
import type { OrderAccess } from '~/server/shop';

import { AgainItems } from './again-shape';

export function askAgainItems(
    { key, number }: OrderAccess,
    owner: Id | null,
    signal: AbortSignal,
): Promise<AgainItems> {
    return askSite(
        apiRoutes.orderAgain(number, key),
        AgainItems,
        signal,
        owner,
    );
}
