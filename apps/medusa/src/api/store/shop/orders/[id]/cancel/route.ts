import type { MedusaResponse } from '@medusajs/framework/http';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { ActorInput } from '@minomarkt/shared/shapes/staff';

import { readInput } from '~/api/read-input';
import {
    actionOf,
    askedOrderOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { cancelOwnOrder } from '~/workflows/checkout/order-actions';
import {
    findAskedOrder,
    viewOfOrder,
} from '~/workflows/checkout/read-order-view';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    const { scope } = request;
    const language = languageOf(request);
    const { orderId, rememberLanguage } = await findAskedOrder(
        scope,
        askedOrderOf(request),
    );
    const input = readInput(ActorInput, actionOf(request));
    await rememberLanguage(language);
    await cancelOwnOrder(scope, { ...input, orderId });
    response
        .set('cache-control', 'no-store')
        .json(await viewOfOrder(scope, orderId, language));
}
