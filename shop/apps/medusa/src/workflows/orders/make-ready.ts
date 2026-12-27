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
import type { OrderStepInput } from '@minomarkt/shared/shapes/order';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { SubjectType } from '../messages/person-message.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readReadyTurn, readyKey } from '../order-messages/ready-turn.ts';
import { useChoiceStock } from '../stock/choice-stock.ts';
import { holdDishStock } from '../stock/dish-stock.ts';
import { readMessageOrderStep, smsValuesOf } from './order-messages.ts';
import { takeStaffStep } from './staff-step.ts';

const OrderedPieces = z.array(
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
                        'items.id',
                        'items.quantity',
                        'items.detail.fulfilled_quantity',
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

function fulfil(orderId: WorkflowData<string>): void {
    holdDishStock(
        transform({ orderId }, (given) => ({ ...given, allowBackorder: true })),
    );
    const lines = readLinesToFulfil({ orderId });
    when(
        'order-is-not-fulfilled',
        { lines },
        (given) => given.lines.length > 0,
    ).then(() => {
        createOrderFulfillmentWorkflow.runAsStep({
            input: transform({ lines, orderId }, (given) => ({
                items: given.lines,
                no_notification: true,
                order_id: given.orderId,
            })),
        });
    });
    useChoiceStock({ orderId });
}

function tellCustomer(orderId: WorkflowData<string>): void {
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

export const makeReady = createWorkflow(
    'make-ready',
    (input: WorkflowData<OrderStepInput>) =>
        new WorkflowResponse(
            takeStaffStep(input, OrderState.Ready, (orderId) => {
                fulfil(orderId);
                tellCustomer(orderId);
            }),
        ),
);
