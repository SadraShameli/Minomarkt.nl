import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { OrderState } from '@minomarkt/shared/values/order';
import { subHours } from 'date-fns';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { readOpenChats } from '../messages/open-chats.ts';
import { syncCards } from './sync-card.ts';

const HOURS_AFTER_A_CHANGE = 24;

const OPEN_STATES: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.CancelRequested,
];

async function readOrders(scope: MedusaContainer): Promise<string[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [open, changes] = await Promise.all([
        orders.listOrderRecords(
            { state: [...OPEN_STATES] },
            { select: ['order_id'], take: null },
        ),
        orders.listOrderStateChanges(
            {
                changed_at: {
                    $gte: subHours(new Date(), HOURS_AFTER_A_CHANGE),
                },
            },
            { select: ['order_id'], take: null },
        ),
    ]);
    return [
        ...new Set([...open, ...changes].map(({ order_id }) => order_id)),
    ];
}

const repairCardsStep = createStep(
    'repair-cards',
    async (_input: undefined, { container }) => {
        const hasChats = (await readOpenChats(container)).length > 0;
        const orders = hasChats ? await readOrders(container) : [];
        let failed = 0;
        for (const orderId of orders) {
            failed += await syncCards(container, orderId);
        }
        return new StepResponse({ failed, orders: orders.length });
    },
);

export const repairCards = createWorkflow(
    'repair-cards',
    () => new WorkflowResponse(repairCardsStep()),
);
