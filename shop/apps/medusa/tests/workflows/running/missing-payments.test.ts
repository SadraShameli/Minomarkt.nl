import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    findMissing,
    PaymentToFind,
    readMissingPayments,
} from '../../../src/workflows/running/missing-payments.ts';

const { readRowsSince } = vi.hoisted(() => ({ readRowsSince: vi.fn() }));

vi.mock('../../../src/modules/mollie/client.ts', () => ({
    MollieResult: { Done: 'done' },
    readRowsSince,
}));
vi.mock('../../../src/modules/payments/index.ts', () => ({
    PAYMENTS_MODULE: 'payments',
}));

function makePayment(id: string, more: object = {}): PaymentToFind {
    return PaymentToFind.parse({
        amount: { currency: 'EUR', value: '24.50' },
        createdAt: '2027-01-09T21:25:00+01:00',
        description: 'Bestelling 1234',
        id,
        metadata: { attemptId: `attempt_${id}` },
        status: 'paid',
        ...more,
    });
}

const NOTHING = { attemptIds: new Set<string>(), mollieIds: new Set<string>() };

const listMolliePayments = vi.fn();
const scope = {
    resolve: () => ({ listMolliePayments }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    listMolliePayments.mockResolvedValue([]);
});

describe('payments that a restore lost', () => {
    it('are shown with amount, time and description', () => {
        expect(findMissing([makePayment('tr_one')], NOTHING)).toEqual([
            expect.objectContaining({
                amountCents: 2450,
                createdAt: '2027-01-09T20:25:00.000Z',
                description: 'Bestelling 1234',
                id: 'tr_one',
            }),
        ]);
    });

    it('are not the ones that the shop knows by number or attempt', () => {
        const payments = [makePayment('tr_one'), makePayment('tr_two')];
        expect(
            findMissing(payments, {
                attemptIds: new Set(['attempt_tr_two']),
                mollieIds: new Set(['tr_one']),
            }),
        ).toEqual([]);
    });

    it('also hold a payment that was not made by the shop', () => {
        const strange = makePayment('tr_one', { metadata: null });
        expect(findMissing([strange], NOTHING)).toHaveLength(1);
    });

    it.each(['failed', 'canceled', 'expired'])(
        'leave a payment out that is %s',
        (status) => {
            expect(
                findMissing([makePayment('tr_one', { status })], NOTHING),
            ).toEqual([]);
        },
    );

    it('are asked from 10 minutes before the restored moment', async () => {
        readRowsSince.mockResolvedValue({
            result: 'done',
            value: [makePayment('tr_one')],
        });
        const restoredAt = new Date('2027-01-09T20:30:00.000Z');
        expect(await readMissingPayments(scope, restoredAt)).toHaveLength(1);
        expect(readRowsSince.mock.calls[0]?.[2]).toEqual(
            new Date('2027-01-09T20:20:00.000Z'),
        );
    });

    it('are never called none when Mollie does not answer', async () => {
        readRowsSince.mockResolvedValue({ detail: '', result: 'no_answer' });
        await expect(readMissingPayments(scope, new Date())).rejects.toThrow(
            'no list',
        );
    });
});
