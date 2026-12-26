import type { MedusaContainer } from '@medusajs/framework/types';
import type {
    PlacedOrder,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';
import { captureException } from '@sentry/bun';

import { describeError } from '../../lib/describe-error.ts';
import { readProblem } from '../../lib/problem.ts';
import { startPayment } from '../payments/start-payment.ts';
import { placeOrder } from '../place/place-order.ts';

export async function orderAndPay(
    scope: MedusaContainer,
    { cardToken, ...order }: PlaceOrderInput,
): Promise<PlacedOrder> {
    const {
        result: { mustStartPayment, ...placed },
    } = await placeOrder(scope).run({ input: order });
    if (!mustStartPayment) {
        return placed;
    }
    const { actor, channel, key, method } = order;
    try {
        const { result } = await startPayment(scope).run({
            input: {
                actor,
                cardToken,
                channel,
                key,
                method,
                orderId: placed.orderId,
            },
        });
        return { ...placed, payAddress: result.payAddress };
    } catch (error) {
        if (readProblem(error) === null) {
            captureException(
                new Error(
                    `The payment of a new order did not start: ${describeError(error)}`,
                ),
            );
        }
        return placed;
    }
}
