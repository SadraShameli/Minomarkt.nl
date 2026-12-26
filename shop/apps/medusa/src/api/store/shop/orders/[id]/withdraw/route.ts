import type { MedusaResponse } from '@medusajs/framework/http';
import { ActionInput } from '@minomarkt/shared/shapes/answers';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { askWithdrawal } from '../../../../../../workflows/checkout/ask-withdrawal.ts';
import {
    findAskedOrder,
    viewOfOrder,
} from '../../../../../../workflows/checkout/read-order-view.ts';
import { readInput } from '../../../../../read-input.ts';
import { askedOrderOf, type VisitorRequest } from '../../../visitor.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    const { body, scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    const { key } = readInput(ActionInput, body);
    await askWithdrawal(scope).run({
        input: {
            actor: { kind: ActorKind.Guest },
            channel: Channel.Site,
            key,
            orderId,
        },
    });
    response
        .set('cache-control', 'no-store')
        .json(await viewOfOrder(scope, orderId));
}
