import type { MedusaResponse } from '@medusajs/framework/http';
import {
    ChangeWayOfPayingInput,
    type PlacedOrder,
} from '@minomarkt/shared/shapes/order';

import { changeOrderWay } from '../../../../../../workflows/checkout/order-actions.ts';
import { findAskedOrder } from '../../../../../../workflows/checkout/read-order-view.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actionOf,
    askedOrderOf,
    type VisitorRequest,
} from '../../../visitor.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<PlacedOrder>,
): Promise<void> {
    const { scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    const input = readInput(ChangeWayOfPayingInput, {
        ...actionOf(request),
        orderId,
    });
    response
        .set('cache-control', 'no-store')
        .json(await changeOrderWay(scope, input));
}
