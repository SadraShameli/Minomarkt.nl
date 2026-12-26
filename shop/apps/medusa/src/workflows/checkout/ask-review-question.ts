import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { ReviewQuestion } from '@minomarkt/shared/shapes/checkout';
import { OrderState } from '@minomarkt/shared/values/order';

import { withOrderLock } from '../../lib/locks.ts';
import { type OrderRow, readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';

interface AskedOrderId {
    readonly orderId: string;
}

const RECEIVED: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
];

export function mayAskForReview({
    google_review_asked_at: askedAt,
    state,
}: Pick<OrderRow, 'google_review_asked_at' | 'state'>): boolean {
    return askedAt === null && RECEIVED.includes(state);
}

const claimQuestion = createStep(
    'claim-review-question',
    async ({ orderId }: AskedOrderId, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const record = await readRecord(orders, orderId);
        if (!mayAskForReview(record)) {
            return new StepResponse<ReviewQuestion, string | null>(
                { ask: false },
                null,
            );
        }
        await orders.updateOrderRecords({
            google_review_asked_at: new Date(),
            id: record.id,
        });
        return new StepResponse<ReviewQuestion, string | null>(
            { ask: true },
            record.id,
        );
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .updateOrderRecords({ google_review_asked_at: null, id });
        }
    },
);

export const askReviewQuestion = createWorkflow(
    'ask-review-question',
    (input: WorkflowData<AskedOrderId>) =>
        new WorkflowResponse(
            withOrderLock(input.orderId, () => claimQuestion(input)),
        ),
);
