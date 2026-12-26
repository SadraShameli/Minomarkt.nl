import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { askForReviews } from '../../src/jobs/review-requests.ts';
import { ORDERS_MODULE } from '../../src/modules/orders/index.ts';
import { REVIEWS_MODULE } from '../../src/modules/reviews/index.ts';

const { plan, send } = vi.hoisted(() => ({
    plan: vi.fn<
        (options: { input: { orderId: string } }) => Promise<void>
    >(),
    send: vi.fn(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));
vi.mock(
    '../../src/workflows/review-requests/plan-review-request.ts',
    () => ({ planReviewRequest: () => ({ run: plan }) }),
);
vi.mock(
    '../../src/workflows/review-requests/send-review-requests.ts',
    () => ({ sendReviewRequests: send }),
);

const listOrderRecords = vi.fn();
const listReviewRequests = vi.fn();
const graph = vi.fn();

const PARTS: Readonly<Record<string, unknown>> = {
    [ContainerRegistrationKeys.QUERY]: { graph },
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
        ['planned', 'lost', 'moved'].map((id) => ({ order_id: id })),
    );
    listReviewRequests.mockResolvedValue([{ order_id: 'planned' }]);
    graph.mockResolvedValue({
        data: [
            { id: 'planned', metadata: null },
            { id: 'lost', metadata: {} },
            { id: 'moved', metadata: { old_id: 1042 } },
        ],
    });
});

describe('the job review-requests', () => {
    it('plans a lost order, never one of the old shop', async () => {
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
        expect(graph).not.toHaveBeenCalled();
    });
});
