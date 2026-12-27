import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';
import { isMollieOff } from '~/modules/mollie/client';
import {
    planChargebacks,
    planOutsideRefunds,
} from '~/workflows/payments/sync-outside';
import { syncPayments } from '~/workflows/payments/sync-payments';

vi.mock('~/modules/mollie/client', () => ({
    isMollieOff: vi.fn(),
}));
vi.mock('~/workflows/payments/attempts', () => ({
    OPEN_ATTEMPTS: [],
}));
vi.mock('~/workflows/payments/handle-message', () => ({
    handleMessage: vi.fn(),
}));
vi.mock('~/workflows/payments/settle-payment', () => ({
    askMollie: vi.fn(),
}));
vi.mock('~/workflows/payments/sync-outside', () => ({
    planChargebacks: vi.fn(),
    planOpenChargebacks: async () => [],
    planOutsideRefunds: vi.fn(),
}));
vi.mock('~/workflows/payments/sync-refunds', () => ({
    planDifferences: async () => [],
    planFailedRefunds: async () => [],
    planRefunds: async () => [],
    planRefundsByHand: async () => [],
    planReturns: async () => [],
    planUntoldRefunds: async () => [],
}));
vi.mock('~/workflows/orders/settle-difference', () => ({
    stoppedChange: { find: async () => [] },
}));
vi.mock('~/workflows/refunds/stopped-cancel', () => ({
    stoppedCancel: { find: async () => [] },
}));

let payments: object[];

const scope = {
    resolve: () => ({
        listJobRuns: async () => [],
        listMollieMessages: async () => [],
        listMolliePayments: async (filters: object) =>
            Object.keys(filters).length === 0 ? payments : [],
        listOrderRecords: async () => [],
    }),
} as unknown as MedusaContainer;

const withoutAnswer = async (): Promise<never> =>
    throwProblem(ProblemCode.PaymentUnanswered, {});

beforeEach(() => {
    payments = [];
    vi.mocked(isMollieOff).mockResolvedValue(false);
    vi.mocked(planChargebacks).mockReset().mockResolvedValue([]);
    vi.mocked(planOutsideRefunds).mockReset().mockResolvedValue([]);
});

describe('comparing with Mollie', () => {
    it('is good without a key while there is no online payment', async () => {
        vi.mocked(isMollieOff).mockResolvedValue(true);
        expect(await syncPayments(scope)).toEqual({ handled: 0 });
        expect(planOutsideRefunds).not.toHaveBeenCalled();
        expect(planChargebacks).not.toHaveBeenCalled();
    });

    it('fails without a key as soon as there is one', async () => {
        vi.mocked(isMollieOff).mockResolvedValue(true);
        vi.mocked(planOutsideRefunds).mockImplementation(withoutAnswer);
        payments = [{ id: 'molpay_1' }];
        await expect(syncPayments(scope)).rejects.toThrow(AggregateError);
    });

    it('fails with a key when Mollie gives no answer', async () => {
        vi.mocked(planChargebacks).mockImplementation(withoutAnswer);
        await expect(syncPayments(scope)).rejects.toThrow(AggregateError);
        expect(planOutsideRefunds).toHaveBeenCalledOnce();
    });
});
