import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { createOrderFulfillmentWorkflow } from '@medusajs/medusa/core-flows';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readReadyTurn, readyKey } from '../order-messages/ready-turn.ts';
import { useChoiceStock } from '../stock/choice-stock.ts';
import { holdDishStock } from '../stock/dish-stock.ts';
import { readMessageOrderStep, smsValuesOf } from './order-messages.ts';

export const OrderedPieces = z.array(
    z.object({
        id: z.string(),
        quantity: z.coerce.number(),
        detail: z.object({ fulfilled_quantity: z.coerce.number() }),
    }),
);

export function linesToFulfil(
    items: z.infer<typeof OrderedPieces>,
): { id: string; quantity: number }[] {
    return items
        .map(({ detail, id, quantity }) => ({
            id,
            quantity: quantity - detail.fulfilled_quantity,
        }))
        .filter(({ quantity }) => quantity > 0);
}

const readLinesToFulfil = createStep(
    'read-lines-to-fulfil',
    async ({ orderId }: { orderId: string }, { container }) => {
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph(
                {
                    entity: 'order',
                    fields: [
                        'items.detail.fulfilled_quantity',
                        'items.id',
                        'items.quantity',
                    ],
                    filters: { id: orderId },
                },
                { throwIfKeyNotFound: true },
            );
        return new StepResponse(
            linesToFulfil(OrderedPieces.parse(data[0]?.items ?? [])),
        );
    },
);

function fulfil(orderId: string): void {
    holdDishStock({ allowBackorder: true, orderId });
    const lines = readLinesToFulfil({ orderId });
    when(
        'order-is-not-fulfilled',
        { lines },
        (given) => given.lines.length > 0,
    ).then(() => {
        createOrderFulfillmentWorkflow.runAsStep({
            input: { items: lines, no_notification: true, order_id: orderId },
        });
    });
}

function tellCustomer(orderId: string): void {
    const order = readMessageOrderStep({ orderId, state: OrderState.Ready });
    const turn = readReadyTurn({ orderId });
    queueMessage(
        transform({ order, turn }, (given) => ({
            key: readyKey(
                given.order.orderId,
                MessageKind.OrderReady,
                given.turn,
            ),
            kind: MessageKind.OrderReady,
            subject: { type: SubjectType.Order, id: given.order.orderId },
            values: { order: given.order.customer },
        })),
    ).config({ name: 'queue-order-ready' });
    queueMessage(
        transform({ order, turn }, (given) => ({
            key: readyKey(
                given.order.orderId,
                MessageKind.OrderReadySms,
                given.turn,
            ),
            kind: MessageKind.OrderReadySms,
            subject: { type: SubjectType.Order, id: given.order.orderId },
            values: smsValuesOf(given.order.customer),
        })),
    ).config({ name: 'queue-order-ready-sms' });
}

export const completeReady = createWorkflow(
    'complete-ready',
    (input: WorkflowData<{ orderId: string }>) => {
        tellCustomer(input.orderId);
        useChoiceStock({ orderId: input.orderId });
        fulfil(input.orderId);
        return new WorkflowResponse(input.orderId);
    },
);
