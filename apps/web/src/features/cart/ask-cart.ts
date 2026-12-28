import type { Id } from '@minomarkt/shared/shapes/basics';

import { pageOf } from '~/lib/page-person';
import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

import { ReadCart } from './cart-shape';

export function askCartNow(
    owner: Id | null,
    signal: AbortSignal,
): Promise<ReadCart> {
    return askSite(apiRoutes.cart, ReadCart, signal, pageOf(owner));
}
