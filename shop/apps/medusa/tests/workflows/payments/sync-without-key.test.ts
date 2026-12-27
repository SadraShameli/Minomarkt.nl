import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import { isMollieOff } from '../../../src/modules/mollie/client.ts';
import {
    planChargebacks,
    planOutsideRefunds,
} from '../../../src/workflows/payments/sync-outside.ts';
import { syncPayments } from '../../../src/workflows/payments/sync-payments.ts';

vi.mock('../../../src/modules/mollie/client.ts', () => ({
    isMollieOff: vi.fn(),
}));
vi.mock('../../../src/workflows/payments/attempts.ts', () => ({
    OPEN_ATTEMPTS: [],
}));
vi.mock('../../../src/workflows/payments/handle-message.ts', () => ({
    handleMessage: vi.fn(),
}));
vi.mock('../../../src/workflows/payments/settle-payment.ts', () => ({
    askMollie: vi.fn(),
}));
vi.mock('../../../src/workflows/payments/sync-outside.ts', () => ({
    planChargebacks: vi.fn(),
    planOpenChargebacks: async () => [],
    planOutsideRefunds: vi.fn(),
}));
vi.mock('../../../src/workflows/payments/sync-refunds.ts', () => ({
    planDifferences: async () => [],
    planFailedRefunds: async () => [],
    planRefunds: async () => [],
    planRefundsByHand: async () => [],
    planReturns: async () => [],
    planUntoldRefunds: async () => [],
}));
vi.mock('../../../src/workflows/payments/stopped-work.ts', () => ({
    planStoppedWork: async () => [],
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
