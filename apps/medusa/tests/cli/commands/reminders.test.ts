import {
    OWNER_CONFIRMS,
    registerServices,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';

const calls = vi.hoisted(() => ({
    findOrderAlerts: vi.fn(),
    findReminders: vi.fn(),
    sendReminders: vi.fn(),
    startJob: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('~/cli/start-job', () => ({
    startJob: calls.startJob,
}));
vi.mock('~/jobs/order-alerts', () => ({
    config: { name: 'order-alerts' },
    findOrderAlerts: calls.findOrderAlerts,
}));
vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));
vi.mock('~/workflows/order-messages/send-reminders', () => ({
    findReminders: calls.findReminders,
    sendReminders: calls.sendReminders,
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async () => ({ order_id: 'order_1' }),
}));

const CUSTOMERS = ['reminders', 'customers'];
const STAFF = ['reminders', 'staff'];

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    registerServices({
        [ORDERS_MODULE]: {
            listOrderRecords: async ({ order_id }: { order_id: string[] }) =>
                order_id.map((id) => ({ order_id: id, visible_number: 1042 })),
        },
    });
    calls.findReminders.mockResolvedValue([{ number: '1042' }]);
});

describe('reminders customers', () => {
    it('names the orders and sends nothing with --dry-run', async () => {
        expect((await runCli(...CUSTOMERS, '--dry-run')).output).toBe(
            '#1042 zou een herinnering krijgen.\n',
        );
        expect(calls.sendReminders).not.toHaveBeenCalled();
    });

    it('sends those that are due, or one order once more', async () => {
        calls.sendReminders.mockResolvedValue(1);
        await runCli(...CUSTOMERS, ...OWNER_CONFIRMS);
        await runCli(...CUSTOMERS, '--order', '1042', ...OWNER_CONFIRMS);
        expect(
            calls.sendReminders.mock.calls.map(([, only]): unknown => only),
        ).toEqual([
            null,
            { again: expect.any(String) as unknown, orderId: 'order_1' },
        ]);
    });

    it('says why one order gets none', async () => {
        calls.sendReminders.mockResolvedValue(0);
        const { output } = await runCli(
            ...CUSTOMERS,
            '--order',
            '1042',
            ...OWNER_CONFIRMS,
        );
        expect(output).toContain('krijgt geen herinnering');
    });
});

describe('reminders staff', () => {
    it('starts the same job, and only names the orders first', async () => {
        calls.findOrderAlerts.mockResolvedValue([
            { kind: 'order_due', subject: { id: 'order_1' } },
        ]);
        expect((await runCli(...STAFF, '--dry-run')).output).toBe(
            'Bijna tijd: #1042.\nOver de tijd: geen.\n',
        );
        expect(calls.startJob).not.toHaveBeenCalled();
        await runCli(...STAFF, ...OWNER_CONFIRMS);
        expect(calls.startJob).toHaveBeenCalledWith(
            expect.anything(),
            'order-alerts',
        );
    });
});
