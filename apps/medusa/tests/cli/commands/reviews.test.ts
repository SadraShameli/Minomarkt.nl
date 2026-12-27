import {
    OWNER_CONFIRMS,
    registerServices,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { type CliResult, runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';

const calls = vi.hoisted(() => ({
    judgeReviewRequest: vi.fn(),
    judgeReviewRequests: vi.fn(),
    sendReviewRequest: vi.fn(),
    sendReviewRequests: vi.fn(),
    settings: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: calls.settings,
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: async () => ({ order_id: 'order_1', visible_number: 1042 }),
}));
vi.mock('~/workflows/review-requests/send-review-requests', async (load) => ({
    ...(await load<object>()),
    judgeReviewRequest: calls.judgeReviewRequest,
    judgeReviewRequests: calls.judgeReviewRequests,
    sendReviewRequest: calls.sendReviewRequest,
    sendReviewRequests: calls.sendReviewRequests,
}));

const REQUEST = ['reviews', 'request'];

function look(...flags: string[]): Promise<CliResult> {
    return runCli(...REQUEST, ...flags, '--dry-run');
}

function useSettings(isOn: boolean, googleUrl: string): void {
    calls.settings.mockResolvedValue({
        googleUrl,
        kinds: { review_request: isOn },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    registerServices({
        [ORDERS_MODULE]: {
            listOrderRecords: async () => [
                { order_id: 'order_1', visible_number: 1042 },
                { order_id: 'order_2', visible_number: 1043 },
            ],
        },
    });
    useSettings(true, 'https://reviews.example.test/');
});

describe('reviews request --dry-run', () => {
    it('says per order what would happen and sends nothing', async () => {
        calls.judgeReviewRequests.mockResolvedValue([
            { orderId: 'order_1', skip: null, state: 'planned' },
            { orderId: 'order_2', skip: 'stopped', state: 'planned' },
            { orderId: 'order_3', skip: 'stopped', state: 'stopped' },
        ]);
        expect((await look()).output).toBe(
            '#1042: krijgt een verzoek\n#1043: Afgemeld\n',
        );
        expect(calls.sendReviewRequests).not.toHaveBeenCalled();
    });

    it('looks at one order', async () => {
        calls.judgeReviewRequest.mockResolvedValue({ skip: 'asked_recently' });
        expect((await look('--order', '#1042')).output).toBe(
            '#1042: Onlangs al gevraagd\n',
        );
        expect(calls.sendReviewRequest).not.toHaveBeenCalled();
    });

    it('says that the link of Google is empty', async () => {
        useSettings(true, '');
        calls.judgeReviewRequests.mockResolvedValue([]);
        expect((await look()).output).toMatch(/niemand[^]*Google/);
    });
});

describe('reviews request', () => {
    it('sends to everybody who is due, and logs who did it', async () => {
        calls.sendReviewRequests.mockResolvedValue({ no_consent: 1, sent: 2 });
        expect((await runCli(...REQUEST, ...OWNER_CONFIRMS)).output).toBe(
            'Verstuurd: 2\nGeen melding gezien of bezwaar gemaakt: 1\n',
        );
        expect(calls.writeLog).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            expect.objectContaining({
                result: 'done',
                subject: 'review-requests',
            }),
        );
    });

    it('sends for one order', async () => {
        calls.sendReviewRequest.mockResolvedValue({
            skip: null,
            state: 'sent',
        });
        const { output } = await runCli(
            ...REQUEST,
            '--order',
            '1042',
            ...OWNER_CONFIRMS,
        );
        expect(output).toBe('#1042: Verstuurd\n');
        expect(calls.sendReviewRequest).toHaveBeenCalledWith(
            expect.anything(),
            'order_1',
        );
    });

    it('logs a failure and lets it be seen', async () => {
        calls.sendReviewRequests.mockRejectedValue(new Error('away'));
        const { exitCode, output } = await runCli(
            ...REQUEST,
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('away');
        expect(calls.writeLog).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ result: 'failed' }),
        );
    });

    it('stops when the mail is off', async () => {
        useSettings(false, '');
        for (const flags of [OWNER_CONFIRMS, ['--dry-run']]) {
            const { exitCode, output } = await runCli(...REQUEST, ...flags);
            expect(exitCode).toBe(1);
            expect(output).toContain('staat uit');
        }
        expect(calls.sendReviewRequests).not.toHaveBeenCalled();
    });
});
