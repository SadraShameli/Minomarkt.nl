import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { askForReviews } from '~/jobs/review-requests';
import { ORDERS_MODULE } from '~/modules/orders/index';
import { REVIEWS_MODULE } from '~/modules/reviews/index';

const { plan, send } = vi.hoisted(() => ({
    plan: vi.fn<(options: { input: { orderId: string } }) => Promise<void>>(),
    send: vi.fn(),
}));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: (job: object) => Object.assign(vi.fn(), { config: job }),
}));
vi.mock('~/workflows/review-requests/plan-review-request', () => ({
    planReviewRequest: () => ({ run: plan }),
}));
vi.mock('~/workflows/review-requests/send-review-requests', () => ({
    sendReviewRequests: send,
}));

const listOrderRecords = vi.fn();
const listReviewRequests = vi.fn();

const PARTS: Readonly<Record<string, unknown>> = {
    [ORDERS_MODULE]: { listOrderRecords },
    [REVIEWS_MODULE]: { listReviewRequests },
};

const scope = {
    resolve: (name: string) => PARTS[name],
} as unknown as MedusaContainer;

function plannedOrders(): string[] {
    return plan.mock.calls.map(([{ input }]) => input.orderId);
}

beforeEach(() => {
    vi.resetAllMocks();
    send.mockResolvedValue({ sent: 1 });
    listOrderRecords.mockResolvedValue(
        ['planned', 'lost'].map((id) => ({ order_id: id })),
    );
    listReviewRequests.mockResolvedValue([{ order_id: 'planned' }]);
});

describe('the job review-requests', () => {
    it('plans an order that was lost, and no other', async () => {
        expect(await askForReviews(scope)).toEqual({ missing: 1, sent: 1 });
        expect(plannedOrders()).toEqual(['lost']);
    });

    it('sends the others after a fault and says that it failed', async () => {
        plan.mockRejectedValueOnce(new Error('invented fault'));
        await expect(askForReviews(scope)).rejects.toThrow('Not every');
        expect(send).toHaveBeenCalledOnce();
    });

    it('sends without picked up orders', async () => {
        listOrderRecords.mockResolvedValue([]);
        expect(await askForReviews(scope)).toEqual({ missing: 0, sent: 1 });
        expect(listReviewRequests).not.toHaveBeenCalled();
    });
});
