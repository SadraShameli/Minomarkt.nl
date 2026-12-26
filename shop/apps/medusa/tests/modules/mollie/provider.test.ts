import type { Logger } from '@medusajs/framework/types';
import { BigNumber } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { MOLLIE_PROVIDER_ID } from '../../../src/modules/mollie/index.ts';
import { MollieProvider } from '../../../src/modules/mollie/provider.ts';

const { closePayment, readPayment, refundPayment } = vi.hoisted(() => ({
    closePayment: vi.fn(),
    readPayment: vi.fn(),
    refundPayment: vi.fn(),
}));

vi.mock('../../../src/modules/mollie/client.ts', () => ({
    closePayment,
    MollieResult: {
        Done: 'done',
        Waiting: 'waiting',
        Refused: 'refused',
        NotFound: 'not_found',
        NoAnswer: 'no_answer',
    },
    readPayment,
    refundPayment,
}));

const session = { session_id: 'payses_1', kept: 'yes' };
const started = { ...session, mollieId: 'tr_1' };
const money = { amount: 25, currency_code: 'eur' };
const warn = vi.fn();
const provider = new MollieProvider({
    logger: { warn } as unknown as Logger,
});

function refund(key: string | undefined, amount: unknown = 5.5) {
    return provider.refundPayment({
        amount: amount as number,
        context: { idempotency_key: key },
        data: { ...started, refunds: { 'mino-refund:1': 're_1' } },
    });
}

function problemOf(work: Promise<unknown>) {
    return work.then(
        () => null,
        (error: unknown) => readProblem(error)?.code ?? error,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('starting a session', () => {
    it('has the name that a region uses', () => {
        expect(MOLLIE_PROVIDER_ID).toBe('pp_mollie');
    });

    it('calls nobody and keeps what it is given', async () => {
        expect(
            await provider.initiatePayment({ ...money, data: started }),
        ).toEqual({
            id: 'payses_1',
            status: 'pending',
            data: { ...session, mollieId: null },
        });
        expect(
            await provider.updatePayment({ ...money, data: started }),
        ).toEqual({ data: started });
        expect(await provider.capturePayment({ data: started })).toEqual({
            data: started,
        });
        expect(readPayment).not.toHaveBeenCalled();
    });
});

describe('authorizing', () => {
    it('waits without a call when Mollie has no payment yet', async () => {
        expect(await provider.authorizePayment({ data: session })).toEqual({
            data: session,
            status: 'pending_authorization',
        });
        expect(readPayment).not.toHaveBeenCalled();
    });

    it.each([
        ['paid', 'captured'],
        ['open', 'pending_authorization'],
        ['pending', 'pending_authorization'],
        ['failed', 'pending_authorization'],
        ['canceled', 'pending_authorization'],
        ['expired', 'pending_authorization'],
    ])('turns %s into %s', async (status, expected) => {
        readPayment.mockResolvedValue({ result: 'done', value: { status } });

        expect(await provider.authorizePayment({ data: started })).toEqual({
            data: started,
            status: expected,
        });
    });

    it.each(['no_answer', 'not_found'])(
        'stops at %s, so nothing counts as booked',
        async (result) => {
            readPayment.mockResolvedValue({ result, detail: 'Invented' });

            expect(
                await problemOf(provider.authorizePayment({ data: started })),
            ).toBe(ProblemCode.PaymentUnanswered);
        },
    );
});

describe('refunding', () => {
    it('keeps the number of every refund by its key', async () => {
        refundPayment.mockResolvedValue({
            result: 'done',
            value: { id: 're_2' },
        });

        expect(await refund('mino-refund:2')).toEqual({
            data: {
                ...started,
                refunds: { 'mino-refund:1': 're_1', 'mino-refund:2': 're_2' },
            },
        });
        expect(refundPayment).toHaveBeenCalledWith({
            amountCents: 550,
            key: 'mino-refund:2',
            paymentId: 'tr_1',
        });
    });

    it.each([
        [new BigNumber('12.45'), 1245],
        [{ value: '12.45', precision: 20 }, 1245],
        ['0.07', 7],
    ])('reads an amount of Medusa as cents', async (amount, amountCents) => {
        refundPayment.mockResolvedValue({
            result: 'done',
            value: { id: 're_2' },
        });
        await refund('mino-refund:2', amount);

        expect(refundPayment).toHaveBeenCalledWith(
            expect.objectContaining({ amountCents }),
        );
    });

    it.each([
        ['waiting', ProblemCode.RefundWaiting],
        ['refused', ProblemCode.RefundRefused],
        ['no_answer', ProblemCode.PaymentUnanswered],
    ])('keeps %s apart', async (result, code) => {
        refundPayment.mockResolvedValue({ result, detail: 'Invented' });

        expect(await problemOf(refund('mino-refund:2'))).toBe(code);
    });

    it('sends nothing without a key or with a part of a cent', async () => {
        await expect(refund(undefined)).rejects.toThrow();
        await expect(refund('mino-refund:2', '5.555')).rejects.toThrow();
        expect(refundPayment).not.toHaveBeenCalled();
    });
});

describe('closing', () => {
    it.each(['done', 'refused', 'no_answer'])(
        'never stops Medusa when the answer is %s',
        async (result) => {
            closePayment.mockResolvedValue({ result, detail: 'Invented' });

            expect(await provider.cancelPayment({ data: started })).toEqual({
                data: started,
            });
            expect(await provider.deletePayment({ data: started })).toEqual({
                data: started,
            });
            expect(warn).toHaveBeenCalledTimes(result === 'done' ? 0 : 2);
        },
    );

    it('calls nobody without a payment at Mollie', async () => {
        await provider.deletePayment({ data: session });

        expect(closePayment).not.toHaveBeenCalled();
    });
});

describe('reading', () => {
    it.each([
        ['paid', 'captured'],
        ['open', 'pending_authorization'],
        ['failed', 'error'],
        ['expired', 'canceled'],
    ])('gives %s as %s', async (status, expected) => {
        readPayment.mockResolvedValue({ result: 'done', value: { status } });

        expect(
            await provider.getPaymentStatus({ data: started }),
        ).toMatchObject({ status: expected });
        expect(await provider.retrievePayment({ data: started })).toEqual({
            data: { ...started, payment: { status } },
        });
    });
});

describe('the address of Medusa itself', () => {
    it('does nothing with a message', async () => {
        expect(await provider.getWebhookActionAndData()).toEqual({
            action: 'not_supported',
        });
    });
});
