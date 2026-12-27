import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { OrderState } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';

export const readReadyTurn = createStep(
    'read-ready-turn',
    async ({ orderId }: { orderId: string }, { container }) => {
        const changes = await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderStateChanges(
                { order_id: orderId },
                { order: { changed_at: 'DESC', id: 'DESC' }, take: null },
            );
        const wasReady = changes.some(
            ({ from_state, to_state }) =>
                from_state === OrderState.Ready ||
                to_state === OrderState.Ready,
        );
        return new StepResponse(wasReady ? (changes[0]?.id ?? null) : null);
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
