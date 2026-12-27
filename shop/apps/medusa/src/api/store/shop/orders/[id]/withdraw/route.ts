import type { MedusaResponse } from '@medusajs/framework/http';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { ActorInput } from '@minomarkt/shared/shapes/staff';

import { readInput } from '~/api/read-input';
import {
    actionOf,
    askedOrderOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { askWithdrawal } from '~/workflows/checkout/ask-withdrawal';
import {
    findAskedOrder,
    viewOfOrder,
} from '~/workflows/checkout/read-order-view';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    const { scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    const input = readInput(ActorInput, actionOf(request));
    await askWithdrawal(scope).run({ input: { ...input, orderId } });
    response
        .set('cache-control', 'no-store')
        .json(await viewOfOrder(scope, orderId));
}
