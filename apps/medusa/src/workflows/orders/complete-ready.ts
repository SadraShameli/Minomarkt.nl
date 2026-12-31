import type {
    FulfillmentWorkflow,
    MedusaContainer,
} from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    createFulfillmentWorkflow,
    createRemoteLinkStep,
    registerOrderFulfillmentStep,
} from '@medusajs/medusa/core-flows';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { SubjectType } from '~/workflows/messages/person-message';
import { queueMessage } from '~/workflows/messages/queue-message';
import { useChoiceStock } from '~/workflows/stock/choice-stock';
import {
    holdDishStock,
    readReservations,
    useDishStock,
} from '~/workflows/stock/dish-stock';

import { readMessageOrderStep, smsValuesOf } from './order-messages';

export const OrderedPieces = z.array(
    z.object({
        id: z.string(),
        quantity: z.coerce.number(),
        detail: z.object({ fulfilled_quantity: z.coerce.number() }),
    }),
);

const FoundFulfillments = z.array(
    z.object({ canceled_at: z.unknown(), id: z.string() }).nullish(),
);

const OrderToFulfil = z.object({
    fulfillments: FoundFulfillments.nullish(),
    items: OrderedPieces,
});

const OrderToPack = z.object({
    items: z.array(
        z.object({
            id: z.string(),
            requires_shipping: z.boolean(),
            title: z.string(),
            variant_barcode: z.string().nullable(),
            variant_sku: z.string().nullable(),
        }),
    ),
    shipping_methods: z
        .array(z.object({ shipping_option_id: z.string() }))
        .min(1),
});

const PickupOption = z.object({
    id: z.string(),
    provider_id: z.string(),
    service_zone: z.object({
        fulfillment_set: z.object({ location: z.object({ id: z.string() }) }),
    }),
});

interface FulfilledSoFar {
    readonly fulfillmentId: string | null;
    readonly isLinked: boolean;
    readonly lines: { id: string; quantity: number }[];
}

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

async function findUnlinked(
    scope: MedusaContainer,
    lineIds: string[],
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'fulfillment',
            fields: ['canceled_at', 'id'],
            filters: { items: { line_item_id: lineIds } },
        });
    const open = FoundFulfillments.parse(data).find(
        (one) => one && !one.canceled_at,
    );
    return open?.id ?? null;
}

const findFulfilled = createStep(
    'find-fulfilled',
    async ({ orderId }: { orderId: string }, { container }) => {
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph(
                {
                    entity: 'order',
                    fields: [
                        'fulfillments.canceled_at',
                        'fulfillments.id',
                        'items.detail.fulfilled_quantity',
                        'items.id',
                        'items.quantity',
                    ],
                    filters: { id: orderId },
                },
                { throwIfKeyNotFound: true },
            );
        const { fulfillments, items } = OrderToFulfil.parse(data[0]);
        const linked = fulfillments?.find((one) => one && !one.canceled_at);
        return new StepResponse<FulfilledSoFar>({
            fulfillmentId:
                linked?.id ??
                (await findUnlinked(
                    container,
                    items.map(({ id }) => id),
                )),
            isLinked: Boolean(linked),
            lines: linesToFulfil(items),
        });
    },
);

const planFulfillment = createStep(
    'plan-fulfillment',
    async (
        { lines, orderId }: Pick<FulfilledSoFar, 'lines'> & { orderId: string },
        { container },
    ) => {
        const query = container.resolve(ContainerRegistrationKeys.QUERY);
        const { data: orders } = await query.graph(
            {
                entity: 'order',
                fields: [
                    'items.id',
                    'items.requires_shipping',
                    'items.title',
                    'items.variant_barcode',
                    'items.variant_sku',
                    'shipping_methods.shipping_option_id',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
        const { items, shipping_methods } = OrderToPack.parse(orders[0]);
        const [{ data: options }, held] = await Promise.all([
            query.graph(
                {
                    entity: 'shipping_option',
                    fields: [
                        'id',
                        'provider_id',
                        'service_zone.fulfillment_set.location.id',
                    ],
                    filters: {
                        id: shipping_methods[0]?.shipping_option_id ?? '',
                    },
                },
                { throwIfKeyNotFound: true },
            ),
            readReservations(
                container,
                lines.map(({ id }) => ({ lineId: id })),
            ),
        ]);
        const option = PickupOption.parse(options[0]);
        const packed = items.flatMap((item) => {
            const line = lines.find(({ id }) => id === item.id);
            return line === undefined ? [] : [{ ...item, ...line }];
        });
        const input: FulfillmentWorkflow.CreateFulfillmentWorkflowInput = {
            delivery_address: {},
            items: packed.map((item) => ({
                barcode: item.variant_barcode ?? '',
                inventory_item_id:
                    held.find(({ lineId }) => lineId === item.id)?.itemId ??
                    null,
                line_item_id: item.id,
                quantity: item.quantity,
                sku: item.variant_sku ?? '',
                title: item.title,
            })),
            location_id: option.service_zone.fulfillment_set.location.id,
            order: { id: orderId },
            packed_at: new Date(),
            provider_id: option.provider_id,
            shipping_option_id: option.id,
        };
        return new StepResponse(input);
    },
);

function fulfil(orderId: string): void {
    const found = findFulfilled({ orderId });
    const made = when(
        'order-has-no-fulfillment',
        { found },
        (given) =>
            given.found.fulfillmentId === null && given.found.lines.length > 0,
    ).then(() => {
        holdDishStock({ allowBackorder: true, orderId });
        return createFulfillmentWorkflow.runAsStep({
            input: planFulfillment({ lines: found.lines, orderId }),
        });
    });
    const fulfillmentId = transform(
        { found, made },
        (given) => given.found.fulfillmentId ?? given.made?.id ?? '',
    );
    when(
        'fulfillment-is-not-linked',
        { found, fulfillmentId },
        (given) => !given.found.isLinked && given.fulfillmentId !== '',
    ).then(() => {
        createRemoteLinkStep([
            {
                [Modules.ORDER]: { order_id: orderId },
                [Modules.FULFILLMENT]: { fulfillment_id: fulfillmentId },
            },
        ]);
    });
    when(
        'order-is-not-fulfilled',
        { found },
        (given) => given.found.lines.length > 0,
    ).then(() => {
        registerOrderFulfillmentStep({
            items: found.lines,
            order_id: orderId,
            reference: Modules.FULFILLMENT,
            reference_id: fulfillmentId,
        });
    });
    useDishStock({ orderId });
}

export const readReadyTurn = createStep(
    'read-ready-turn',
    async ({ orderId }: { orderId: string }, { container }) => {
        const [, ...before] = await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderStateChanges(
                { order_id: orderId },
                { order: { changed_at: 'DESC', id: 'DESC' }, take: null },
            );
        const wasReady = before.some(
            ({ from_state, to_state }) =>
                from_state === OrderState.Ready ||
                to_state === OrderState.Ready,
        );
        return new StepResponse(wasReady ? (before[0]?.id ?? null) : null);
    },
);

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
            language: given.order.shop.language,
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
            language: given.order.shop.language,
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

export function readyKey(
    orderId: string,
    kind: string,
    turn: string | null,
): string {
    return ['order', orderId, kind, turn]
        .filter((part) => part !== null)
        .join(':');
}
