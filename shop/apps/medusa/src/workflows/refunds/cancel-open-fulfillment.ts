import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { cancelOrderFulfillmentWorkflow } from '@medusajs/medusa/core-flows';

export async function findOpenFulfillment(
    scope: MedusaContainer,
    orderId: string,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: ['fulfillments.canceled_at', 'fulfillments.id'],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    const open = (data[0]?.fulfillments ?? []).find(
        (fulfillment) => fulfillment && !fulfillment.canceled_at,
    );
    return open?.id ?? null;
}

export function cancelOpenFulfillment(
    orderId: WorkflowData<string>,
    fulfillmentId: WorkflowData<string | null>,
): void {
    when(
        'order-has-open-fulfillment',
        { fulfillmentId },
        (given) => given.fulfillmentId !== null,
    ).then(() => {
        cancelOrderFulfillmentWorkflow.runAsStep({
            input: transform({ fulfillmentId, orderId }, (given) => ({
                order_id: given.orderId,
                fulfillment_id: given.fulfillmentId ?? '',
            })),
        });
    });
}
