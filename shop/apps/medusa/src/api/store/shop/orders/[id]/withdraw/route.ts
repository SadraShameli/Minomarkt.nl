import type { MedusaResponse } from '@medusajs/framework/http';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { ActorInput } from '@minomarkt/shared/shapes/staff';

import { askWithdrawal } from '../../../../../../workflows/checkout/ask-withdrawal.ts';
import {
    findAskedOrder,
    viewOfOrder,
} from '../../../../../../workflows/checkout/read-order-view.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actionOf,
    askedOrderOf,
    type VisitorRequest,
} from '../../../visitor.ts';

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
