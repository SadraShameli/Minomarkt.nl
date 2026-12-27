import { matching } from '@minomarkt/medusa/tests/matching';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import reminders from '~/scripts/shop/reminders';

import { contextWith, onlyLook } from './person.ts';

const calls = vi.hoisted(() => ({
    findOrderAlerts: vi.fn(),
    findReminders: vi.fn(),
    sendReminders: vi.fn(),
    startJob: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('~/jobs/order-alerts', () => ({
    config: { name: 'order-alerts' },
    findOrderAlerts: calls.findOrderAlerts,
}));
vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));
vi.mock('~/scripts/shop-runner/start-job', () => ({
    startJob: calls.startJob,
}));
vi.mock('~/workflows/order-messages/send-reminders', () => ({
    findReminders: calls.findReminders,
    sendReminders: calls.sendReminders,
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async () => ({ order_id: 'order_1' }),
}));

const { customers, staff } = reminders.works;
const context = contextWith({
    resolve: () => ({
        listOrderRecords: async ({ order_id }: { order_id: string[] }) =>
            order_id.map((id) => ({
                order_id: id,
                visible_number: id === 'order_1' ? 1042 : 1043,
            })),
    }),
});

beforeEach(() => {
    vi.resetAllMocks();
    calls.findReminders.mockResolvedValue([{ number: '1042' }]);
});

describe('reminders customers', () => {
    it('names the orders and sends nothing with test', async () => {
        expect(await onlyLook(customers, context, {})).toEqual({
            lines: ['#1042 zou een herinnering krijgen.'],
        });
        expect(calls.sendReminders).not.toHaveBeenCalled();
    });

    it('sends those that are due, or one order once more', async () => {
        calls.sendReminders.mockResolvedValue(1);
        await customers?.run(context, {});
        await customers?.run(context, { order: '1042' });
        expect(
            calls.sendReminders.mock.calls.map(([, only]): unknown => only),
        ).toEqual([
            null,
            { again: matching(expect.any(String)), orderId: 'order_1' },
        ]);
    });

    it('says why one order gets none', async () => {
        calls.sendReminders.mockResolvedValue(0);
        expect(await customers?.run(context, { order: '1042' })).toEqual({
            lines: [expect.stringContaining('krijgt geen herinnering')],
        });
    });
});

describe('reminders staff', () => {
    it('starts the same job, and only names the orders with test', async () => {
        calls.findOrderAlerts.mockResolvedValue([
            { kind: 'order_due', subject: { id: 'order_1' } },
        ]);
        expect(await onlyLook(staff, context, {})).toEqual({
            lines: ['Bijna tijd: #1042.', 'Over de tijd: geen.'],
        });
        expect(calls.startJob).not.toHaveBeenCalled();
        await staff?.run(context, {});
        expect(calls.startJob).toHaveBeenCalledWith(context, 'order-alerts');
    });
});
