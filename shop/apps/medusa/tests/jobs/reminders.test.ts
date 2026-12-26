import type { MedusaContainer } from '@medusajs/framework/types';
import { RefundState } from '@minomarkt/shared/values/order';
import { subDays, subHours } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { remindCustomers } from '../../src/jobs/reminders.ts';
import { PAYMENTS_MODULE } from '../../src/modules/payments/index.ts';
import { SYSTEM_MODULE } from '../../src/modules/system/index.ts';

const calls = vi.hoisted(() => ({
    readMailStart: vi.fn(),
    refund: vi.fn(),
    sendReminders: vi.fn(),
    sendStockAlerts: vi.fn(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));
vi.mock(
    '../../src/workflows/messages/mail-start.ts',
    async (original) => ({
        ...(await original<object>()),
        readMailStart: calls.readMailStart,
    }),
);
vi.mock(
    '../../src/workflows/order-messages/queue-refund-message.ts',
    () => ({ queueRefundMessage: () => ({ run: calls.refund }) }),
);
vi.mock('../../src/workflows/order-messages/send-reminders.ts', () => ({
    sendReminders: calls.sendReminders,
}));
vi.mock('../../src/workflows/stock-alerts/send-stock-alerts.ts', () => ({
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
    calls.sendReminders.mockResolvedValue(2);
    calls.sendStockAlerts.mockResolvedValue(1);
    listMessages.mockResolvedValue([]);
    listRefundRecords.mockResolvedValue([refund('refrec_1')]);
});

describe('the job reminders', () => {
    it('finds a refund and a dish whose event was lost', async () => {
        expect(await remindCustomers(scope)).toEqual({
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

    it('leaves refunds of the old shop alone', async () => {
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
        expect(calls.sendStockAlerts).toHaveBeenCalledOnce();
    });
});
