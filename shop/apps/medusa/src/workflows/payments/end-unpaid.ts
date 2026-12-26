import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { EndUnpaidInput } from '@minomarkt/shared/shapes/order';
import { CancelCause } from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { readProblem } from '../../lib/problem.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { startCancel } from '../refunds/cancel-order.ts';
import { askMollie } from './settle-payment.ts';
import { isUnpaid } from './unpaid-order.ts';

export async function endUnpaid(
    scope: MedusaContainer,
    { orderId }: EndUnpaidInput,
): Promise<boolean> {
    try {
        await askMollie(scope, orderId);
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.PaymentUnanswered) {
            return false;
        }
        throw error;
    }
    const { state } = await readRecord(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    if (!isUnpaid(state)) {
        return false;
    }
    await startCancel(scope, {
        actor: { kind: ActorKind.System },
        channel: Channel.System,
        key: `end-unpaid:${orderId}`,
        orderId,
        cause: CancelCause.Unpaid,
        reason: '',
        seenState: state,
    });
    return true;
}
