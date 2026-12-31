import type { MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import type {
    PlacedOrder,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';

import { describeError } from '~/lib/describe-error';
import { readProblem } from '~/lib/problem';
import { beginPayment } from '~/workflows/payments/begin-payment';
import { placeOrder } from '~/workflows/place/place-order';

export async function orderAndPay(
    scope: MedusaContainer,
    { cardToken, ...order }: PlaceOrderInput,
): Promise<PlacedOrder> {
    const { mustStartPayment, ...placed } = await placeOrder(scope, order);
    if (!mustStartPayment) {
        return placed;
    }
    const { actor, channel, expectedTotalCents, key, method } = order;
    try {
        const payAddress = await beginPayment(scope, {
            actor,
            cardToken,
            channel,
            key,
            language: order.language,
            method,
            orderId: placed.orderId,
            placedForCents: expectedTotalCents,
        });
        return { ...placed, payAddress };
    } catch (error) {
        if (readProblem(error) === null) {
            captureError(
                new Error(
                    `The payment of a new order did not start: ${describeError(error)}`,
                ),
            );
        }
        return placed;
    }
}
