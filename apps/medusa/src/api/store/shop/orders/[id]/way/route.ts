import type { MedusaResponse } from '@medusajs/framework/http';
import {
    ChangeWayOfPayingInput,
    type PlacedOrder,
} from '@minomarkt/shared/shapes/order';

import { readInput } from '~/api/read-input';
import {
    actionOf,
    askedOrderOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { changeOrderWay } from '~/workflows/checkout/order-actions';
import { findAskedOrder } from '~/workflows/checkout/read-order-view';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<PlacedOrder>,
): Promise<void> {
    const { scope } = request;
    const language = languageOf(request);
    const { orderId, rememberLanguage } = await findAskedOrder(
        scope,
        askedOrderOf(request),
    );
    const input = readInput(ChangeWayOfPayingInput, {
        ...actionOf(request),
        language,
        orderId,
    });
    await rememberLanguage(language);
    response
        .set('cache-control', 'no-store')
        .json(await changeOrderWay(scope, input));
}
