import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { completeCartWorkflow } from '@medusajs/medusa/core-flows';
import { addMinutes } from '@minomarkt/shared/dates';

import { withCartLock } from '../../../apps/medusa/src/lib/locks.ts';
import {
    checkBeforeOrder,
    checkTotal,
    type OrderCartInput,
} from '../../../apps/medusa/src/workflows/place/check-before-order.ts';
import { openPaymentSession } from '../../../apps/medusa/src/workflows/place/payment-session.ts';
import { savePlacing } from '../../../apps/medusa/src/workflows/place/placing.ts';

const MINUTES_AGO = 6;

const stopBeforeOurRecord = createWorkflow(
    'stop-before-our-record',
    (input: WorkflowData<OrderCartInput>) => {
        const orderId = withCartLock(input.cartId, () => {
            const checked = checkBeforeOrder(input);
            const placing = checkTotal({ checked, input });
            savePlacing({ cartId: input.cartId, placing });
            openPaymentSession(
                transform({ input, placing }, (data) => ({
                    cartId: data.input.cartId,
                    paysOnline: data.placing.paysOnline,
                })),
            );
            return completeCartWorkflow.runAsStep({
                input: { id: input.cartId },
            }).id;
        });
        return new WorkflowResponse(orderId);
    },
);

export async function crashOrder(
    scope: MedusaContainer,
    input: OrderCartInput,
): Promise<string> {
    const { result } = await stopBeforeOurRecord(scope).run({ input });
    await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)('order')
        .where({ id: result })
        .update({ created_at: addMinutes(new Date(), -MINUTES_AGO) });
    return result;
}
