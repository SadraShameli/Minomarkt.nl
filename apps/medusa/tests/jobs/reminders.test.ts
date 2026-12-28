import type { MedusaContainer } from '@medusajs/framework/types';
import { RefundState } from '@minomarkt/shared/values/order';
import { subDays, subHours } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { remindCustomers } from '~/jobs/reminders';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import { SYSTEM_MODULE } from '~/modules/system/index';

const calls = vi.hoisted(() => ({
    paymentLinks: vi.fn(),
    readMailStart: vi.fn(),
    refund: vi.fn(),
    sendReminders: vi.fn(),
    sendStockAlerts: vi.fn(),
}));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: (job: object) => Object.assign(vi.fn(), { config: job }),
}));
vi.mock('~/workflows/messages/mail-start', async (original) => ({
    ...(await original<object>()),
    readMailStart: calls.readMailStart,
}));
vi.mock('~/workflows/order-messages/queue-refund-message', () => ({
    queueRefundMessage: () => ({ run: calls.refund }),
}));
vi.mock('~/workflows/orders/lost-payment-links', () => ({
    sendLostPaymentLinks: calls.paymentLinks,
}));
vi.mock('~/workflows/order-messages/send-reminders', () => ({
    sendReminders: calls.sendReminders,
}));
vi.mock('~/workflows/stock-alerts/send-stock-alerts', () => ({
    sendStockAlerts: calls.sendStockAlerts,
}));

const AT = subHours(new Date(), 1);

const listMessages = vi.fn();
const listRefundRecords = vi.fn();

const PARTS: Readonly<Record<string, unknown>> = {
    [PAYMENTS_MODULE]: { listRefundRecords },
    [SYSTEM_MODULE]: { listMessages },
};

const scope = {
    resolve: (name: string) => PARTS[name],
} as unknown as MedusaContainer;

function refund(id: string, changes: object = {}) {
    return {
        created_at: AT,
        id,
        order_id: 'order_1',
        requested_at: AT,
        state: RefundState.Done,
        ...changes,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readMailStart.mockResolvedValue(subDays(new Date(), 7));
    calls.paymentLinks.mockResolvedValue(3);
    calls.sendReminders.mockResolvedValue(2);
    calls.sendStockAlerts.mockResolvedValue(1);
    listMessages.mockResolvedValue([]);
    listRefundRecords.mockResolvedValue([refund('refrec_1')]);
});

describe('the job reminders', () => {
    it('finds a refund and a dish whose event was lost', async () => {
        expect(await remindCustomers(scope)).toEqual({
            paymentLinks: 3,
            refunds: 1,
            reminders: 2,
            stockAlerts: 1,
        });
        expect(calls.refund).toHaveBeenCalledExactlyOnceWith({
            input: { orderId: 'order_1', refundId: 'refrec_1' },
        });
        expect(calls.sendStockAlerts).toHaveBeenCalledWith(scope);
    });

    it('takes a refund over two payments once', async () => {
        listRefundRecords.mockResolvedValue([
            refund('refrec_1'),
            refund('refrec_2'),
        ]);
        await remindCustomers(scope);
        expect(calls.refund).toHaveBeenCalledOnce();
    });

    it('leaves a refund alone whose mail is known', async () => {
        listRefundRecords.mockResolvedValue([
            refund('refrec_1'),
            refund('refrec_2'),
        ]);
        listMessages.mockResolvedValue([
            { key: 'order:order_1:order_refunded:refrec_1' },
        ]);
        await remindCustomers(scope);
        expect(calls.refund).not.toHaveBeenCalled();
    });

    it('leaves a refund alone from before the mails began', async () => {
        listRefundRecords.mockResolvedValue([
            refund('refrec_1', { requested_at: subDays(AT, 2) }),
        ]);
        await remindCustomers(scope);
        expect(calls.refund).not.toHaveBeenCalled();
    });

    it('looks for no refunds while their mails are off', async () => {
        calls.readMailStart.mockResolvedValue(null);
        await remindCustomers(scope);
        expect(listRefundRecords).not.toHaveBeenCalled();
    });

    it('does the other parts when one fails', async () => {
        calls.sendReminders.mockRejectedValue(new Error('invented fault'));
        await expect(remindCustomers(scope)).rejects.toThrow('Not every part');
        expect(calls.refund).toHaveBeenCalledOnce();
        expect(calls.paymentLinks).toHaveBeenCalledOnce();
        expect(calls.sendStockAlerts).toHaveBeenCalledOnce();
    });
});
