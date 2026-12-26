import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeMissingAccounts } from '../../src/jobs/order-accounts.ts';

const { makeAccountFromOrder } = vi.hoisted(() => ({
    makeAccountFromOrder: vi.fn(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));
vi.mock('../../src/workflows/account/make-account-from-order.ts', () => ({
    ENDED_BY_CANCEL: ['cancel_requested', 'cancelled'],
    makeAccountFromOrder,
    OrderAccount: { Made: 'made' },
}));

const listOrderRecords = vi.fn();
const scope = {
    resolve: () => ({ listOrderRecords }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    listOrderRecords
        .mockReset()
        .mockResolvedValue([{ order_id: 'order_1' }, { order_id: 'order_2' }]);
    makeAccountFromOrder.mockReset().mockResolvedValue('made');
});

afterEach(() => {
    vi.useRealTimers();
});

describe('order-accounts', () => {
    it('looks only at orders whose event had 10 minutes', async () => {
        makeAccountFromOrder.mockResolvedValueOnce('not_needed');
        expect(await makeMissingAccounts(scope)).toEqual({ made: 1 });
        expect(listOrderRecords.mock.calls[0]?.[0]).toMatchObject({
            received_at: { $lt: new Date('2027-01-09T11:50:00Z') },
            wants_account: true,
        });
    });

    it('goes on after a fault, and still fails', async () => {
        makeAccountFromOrder.mockRejectedValueOnce(new Error('invented'));
        await expect(makeMissingAccounts(scope)).rejects.toThrow(
            'Some orders got no account.',
        );
        expect(makeAccountFromOrder).toHaveBeenCalledTimes(2);
    });
});
