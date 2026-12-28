import type { Id } from '@minomarkt/shared/shapes/basics';

import { pageOf } from '~/lib/page-person';
import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

import { CheckoutNow } from './checkout-now';

export function askCheckoutNow(
    owner: Id | null,
    signal: AbortSignal,
): Promise<CheckoutNow> {
    return askSite(apiRoutes.checkout, CheckoutNow, signal, pageOf(owner));
}
