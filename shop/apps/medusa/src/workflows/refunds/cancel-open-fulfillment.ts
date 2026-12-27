import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import {
    cancelFulfillmentWorkflow,
    cancelOrderFulfillmentWorkflow,
} from '@medusajs/medusa/core-flows';
import { z } from 'zod';

const FulfilledItems = z.array(
    z.object({
        detail: z.object({ fulfilled_quantity: z.coerce.number() }),
    }),
);

interface OpenFulfillment {
    readonly fulfillmentId: string | null;
    readonly orderId: string;
}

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

const readUndoneFulfillment = createStep(
    'read-undone-fulfillment',
    async ({ fulfillmentId, orderId }: OpenFulfillment, { container }) => {
        if (fulfillmentId === null) {
            return new StepResponse({ onOrder: null, undone: null });
        }
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph(
                {
                    entity: 'order',
                    fields: ['items.id', 'items.detail.fulfilled_quantity'],
                    filters: { id: orderId },
                },
                { throwIfKeyNotFound: true },
            );
        const isUndone = FulfilledItems.parse(data[0]?.items ?? []).every(
            ({ detail }) => detail.fulfilled_quantity === 0,
        );
        return new StepResponse({
            onOrder: isUndone ? null : fulfillmentId,
            undone: isUndone ? fulfillmentId : null,
        });
    },
);

export function cancelOpenFulfillment(
    orderId: WorkflowData<string>,
    fulfillmentId: WorkflowData<string | null>,
): void {
    const open = readUndoneFulfillment({ fulfillmentId, orderId });
    when(
        'order-has-open-fulfillment',
        { open },
        (given) => given.open.onOrder !== null,
    ).then(() => {
        cancelOrderFulfillmentWorkflow.runAsStep({
            input: transform({ open, orderId }, (given) => ({
                order_id: given.orderId,
                fulfillment_id: given.open.onOrder ?? '',
            })),
        });
    });
    when(
        'fulfillment-is-undone-on-the-order',
        { open },
        (given) => given.open.undone !== null,
    ).then(() => {
        cancelFulfillmentWorkflow.runAsStep({
            input: transform({ open }, (given) => ({
                id: given.open.undone ?? '',
            })),
        });
    });
}
