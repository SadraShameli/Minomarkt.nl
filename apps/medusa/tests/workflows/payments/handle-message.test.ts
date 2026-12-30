import type { MedusaContainer } from '@medusajs/framework/types';
import { PaymentState } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MollieResult } from '~/modules/mollie/client';
import type { AttemptRow } from '~/workflows/payments/attempts';
import { handleMessage } from '~/workflows/payments/handle-message';

import { ORDER, pretendPayments } from './pretend-payments';

const { readPayment, settlePayment } = vi.hoisted(() => ({
    readPayment: vi.fn(),
    settlePayment: vi.fn(),
}));

vi.mock('~/modules/mollie/client', async (original) => ({
    ...(await original<object>()),
    readPayment,
}));
vi.mock('~/workflows/payments/settle-payment', () => ({
    settlePayment,
}));

let message: Record<string, unknown>;
let payments: ReturnType<typeof pretendPayments>;
let scope: MedusaContainer;

function atMollie(metadata: object | null) {
    readPayment.mockResolvedValue({
        result: MollieResult.Done,
        value: { id: 'tr_invented', metadata },
    });
}

function handle(): Promise<void> {
    return handleMessage(scope, { messageId: 'molmsg_1' });
}

beforeEach(async () => {
    readPayment.mockReset();
    settlePayment.mockReset().mockResolvedValue('book');
    message = {
        id: 'molmsg_1',
        mollie_id: 'tr_invented',
        attempts: 0,
        error: null,
        handled_at: null,
    };
    payments = pretendPayments();
    const service = {
        ...payments.service,
        listMolliePayments: async (wanted: Partial<AttemptRow>) =>
            [...payments.rows.values()].filter((row) =>
                Object.entries(wanted).every(
                    ([name, value]) => Reflect.get(row, name) === value,
                ),
            ),
        listMollieMessages: async () => [message],
        updateMollieMessages: async (values: object) => {
            message = { ...message, ...values };
        },
    };
    scope = { resolve: () => service } as unknown as MedusaContainer;
    await payments.service.createMolliePayments({
        id: 'molpay_1',
        state: PaymentState.Replaced,
    });
});

describe('handleMessage', () => {
    it('settles an attempt by its number, once', async () => {
        await payments.service.updateMolliePayments({
            id: 'molpay_1',
            mollie_id: 'tr_invented',
        });
        await handle();
        await handle();
        expect(settlePayment).toHaveBeenCalledOnce();
        expect(readPayment).not.toHaveBeenCalled();
        expect(message.handled_at).toBeInstanceOf(Date);
    });

    it('finds an attempt without a number by our ids', async () => {
        atMollie({
            key: 'mino-pay:molpay_1',
            orderId: ORDER.order_id,
            attemptId: 'molpay_1',
        });
        await handle();
        expect(payments.rows.get('molpay_1')?.mollie_id).toBe('tr_invented');
        expect(settlePayment).toHaveBeenCalledWith(scope, {
            orderId: ORDER.order_id,
            paymentId: 'molpay_1',
        });
    });

    it('does not attach a payment with conflicting references', async () => {
        atMollie({
            attemptId: 'molpay_1',
            orderId: ORDER.order_id,
            key: 'mino-pay:other',
        });
        await expect(handle()).rejects.toThrow('Invalid Mollie');
        expect(payments.rows.get('molpay_1')?.mollie_id).toBeNull();
        expect(settlePayment).not.toHaveBeenCalled();
    });

    it('does nothing for a payment without our ids', async () => {
        atMollie(null);
        await handle();
        expect(settlePayment).not.toHaveBeenCalled();
        expect(message.handled_at).toBeInstanceOf(Date);
    });

    it('stays open while Mollie does not answer', async () => {
        readPayment.mockResolvedValue({
            result: MollieResult.NoAnswer,
            detail: '',
        });
        await expect(handle()).rejects.toThrow();
        expect(message).toMatchObject({ attempts: 1, handled_at: null });
    });

    it('stays open when booking fails', async () => {
        atMollie({
            key: 'mino-pay:molpay_1',
            orderId: ORDER.order_id,
            attemptId: 'molpay_1',
        });
        settlePayment.mockRejectedValue(new Error('Invented fault'));
        await expect(handle()).rejects.toThrow('Invented fault');
        expect(message).toMatchObject({ error: 'Error', handled_at: null });
    });
});
