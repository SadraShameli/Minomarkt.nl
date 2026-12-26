import type { MedusaContainer } from '@medusajs/framework/types';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import reviews from '../../../src/scripts/shop/reviews.ts';

const calls = vi.hoisted(() => ({
    judgeReviewRequest: vi.fn(),
    judgeReviewRequests: vi.fn(),
    sendReviewRequest: vi.fn(),
    sendReviewRequests: vi.fn(),
    settings: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('../../../src/modules/staff/access/log.ts', async (load) => ({
    ...(await load<
        typeof import('../../../src/modules/staff/access/log.ts')
    >()),
    writeLog: calls.writeLog,
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: calls.settings,
}));
vi.mock('../../../src/workflows/staff-orders/read/find-record.ts', () => ({
    findRecord: async () => ({ order_id: 'order_1', visible_number: 1042 }),
}));
vi.mock(
    '../../../src/workflows/review-requests/send-review-requests.ts',
    async (load) => ({
        ...(await load<
            typeof import('../../../src/workflows/review-requests/send-review-requests.ts')
        >()),
        judgeReviewRequest: calls.judgeReviewRequest,
        judgeReviewRequests: calls.judgeReviewRequests,
        sendReviewRequest: calls.sendReviewRequest,
        sendReviewRequests: calls.sendReviewRequests,
    }),
);

const context = {
    page: 1,
    person: {
        email: 'owner@example.test',
        id: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: 'user_owner',
    },
    scope: {
        resolve: () => ({
            listOrderRecords: async () => [
                { order_id: 'order_1', visible_number: 1042 },
                { order_id: 'order_2', visible_number: 1043 },
            ],
        }),
    } as unknown as MedusaContainer,
};
const { request } = reviews.works;

function look(input: object) {
    if (!request?.changes) {
        throw new Error('This command changes something.');
    }
    return request.test({ ...context, person: null }, input);
}

function useSettings(isOn: boolean, googleUrl: string): void {
    calls.settings.mockResolvedValue({
        googleUrl,
        kinds: { review_request: isOn },
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    useSettings(true, 'https://reviews.example.test/');
});

describe('reviews request test', () => {
    it('says per order what would happen and sends nothing', async () => {
        calls.judgeReviewRequests.mockResolvedValue([
            { orderId: 'order_1', skip: null, state: 'planned' },
            { orderId: 'order_2', skip: 'stopped', state: 'planned' },
            { orderId: 'order_3', skip: 'stopped', state: 'stopped' },
        ]);
        expect(await look({})).toEqual({
            lines: ['#1042: krijgt een verzoek', '#1043: Afgemeld'],
        });
        expect(calls.sendReviewRequests).not.toHaveBeenCalled();
    });

    it('looks at one order', async () => {
        calls.judgeReviewRequest.mockResolvedValue({ skip: 'asked_recently' });
        expect(await look({ order: '#1042' })).toEqual({
            lines: ['#1042: Onlangs al gevraagd'],
        });
        expect(calls.sendReviewRequest).not.toHaveBeenCalled();
    });

    it('says that the link of Google is empty', async () => {
        useSettings(true, '');
        calls.judgeReviewRequests.mockResolvedValue([]);
        expect(await look({})).toEqual({
            lines: [
                expect.stringContaining('niemand'),
                expect.stringContaining('Google'),
            ],
        });
    });
});

describe('reviews request', () => {
    it('sends to everybody who is due, and logs who did it', async () => {
        calls.sendReviewRequests.mockResolvedValue({ no_consent: 1, sent: 2 });
        expect(await request?.run(context, {})).toEqual({
            lines: [
                'Verstuurd: 2',
                'Geen melding gezien of bezwaar gemaakt: 1',
            ],
        });
        expect(calls.writeLog).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            expect.objectContaining({
                result: 'done',
                subject: 'review-requests',
            }),
        );
    });

    it('sends for one order', async () => {
        calls.sendReviewRequest.mockResolvedValue({ skip: null, state: 'sent' });
        expect(await request?.run(context, { order: '1042' })).toEqual({
            lines: ['#1042: Verstuurd'],
        });
        expect(calls.sendReviewRequest).toHaveBeenCalledWith(
            context.scope,
            'order_1',
        );
    });

    it('logs a failure and lets it be seen', async () => {
        calls.sendReviewRequests.mockRejectedValue(new Error('away'));
        await expect(request?.run(context, {})).rejects.toThrow('away');
        expect(calls.writeLog).toHaveBeenCalledWith(
            context.scope,
            expect.objectContaining({ result: 'failed' }),
        );
    });

    it('stops when the mail is off', async () => {
        useSettings(false, '');
        await expect(request?.run(context, {})).rejects.toThrow('staat uit');
        await expect(look({})).rejects.toThrow('staat uit');
        expect(calls.sendReviewRequests).not.toHaveBeenCalled();
    });
});
