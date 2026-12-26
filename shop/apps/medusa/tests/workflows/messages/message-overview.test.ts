import type { MedusaContainer } from '@medusajs/framework/types';
import { MessageState } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LastJobRun } from '../../../src/modules/system/service.ts';
import {
    readJobs,
    readMessages,
    readMessagesOfOrder,
} from '../../../src/workflows/messages/message-overview.ts';

const { loadJobs } = vi.hoisted(() => ({ loadJobs: vi.fn() }));

vi.mock('../../../src/lib/jobs/run-job.ts', () => ({ loadJobs }));

const NOW = new Date('2027-01-09T12:00:00.000Z');
const PERIOD = { from: new Date('2027-01-02T12:00:00.000Z'), until: NOW };

const row = {
    attempts: 6,
    channel: 'email',
    created_at: NOW,
    due_at: NOW,
    id: 'msg_1',
    key: 'order:order_1:order_ready',
    kind: 'order_ready',
    last_error: 'no_answer 503',
    lease_until: null,
    person: 'invented-person-key',
    place: null,
    receiver: 'anna@example.test',
    result: null,
    sent_at: null,
    service_number: null,
    state: 'failed',
    subject: 'order:order_1',
    values: 'invented-encrypted-link',
};

const system = {
    countMessages: vi.fn(),
    lastJobRuns: vi.fn<() => Promise<LastJobRun[]>>(),
    listMessages: vi.fn(),
};
const scope = { resolve: () => system } as unknown as MedusaContainer;

function runAt(
    job: string,
    started: string,
    complete: boolean,
): LastJobRun {
    const moment = new Date(started);
    return {
        complete,
        error: complete ? null : 'Error',
        finished_at: moment,
        job,
        result: null,
        started_at: moment,
        turn: started,
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    system.listMessages.mockResolvedValue([row]);
    system.countMessages.mockResolvedValue([]);
});

describe('messages for staff', () => {
    it('show kind, channel, time and result', async () => {
        const counts = [{ channel: 'email', number: 3, state: 'sent' }];
        system.countMessages.mockResolvedValue(counts);
        const found = await readMessages(scope, MessageState.Failed, PERIOD);
        expect(found.counts).toEqual(counts);
        expect(found.messages[0]).toMatchObject({
            canTryAgain: true,
            channel: 'email',
            error: 'no_answer 503',
            kind: 'order_ready',
            label: 'Klaar om op te halen',
            subject: { id: 'order_1', type: 'order' },
        });
        expect(system.listMessages.mock.calls[0]?.[0]).toEqual({
            created_at: { $gte: PERIOD.from, $lt: PERIOD.until },
            state: 'failed',
        });
    });

    it('never hold a receiver, a key of a person or the values', async () => {
        const text = JSON.stringify([
            await readMessages(scope, MessageState.Failed, PERIOD),
            await readMessagesOfOrder(scope, 'order_1'),
        ]);
        expect(text).not.toContain('anna@example.test');
        expect(text).not.toContain('invented-');
    });

    it('can be only the alerts of the dashboard', async () => {
        await readMessages(scope, MessageState.Sent, PERIOD, {
            place: 'dashboard',
        });
        expect(system.listMessages.mock.calls[0]?.[0]).toMatchObject({
            place: 'dashboard',
        });
    });

    it('cannot be tried again without their values', async () => {
        system.listMessages.mockResolvedValue([{ ...row, values: null }]);
        const [message] = await readMessagesOfOrder(scope, 'order_1');
        expect(message?.canTryAgain).toBe(false);
    });

    it('keep the name of a kind that ended', async () => {
        system.listMessages.mockResolvedValue([{ ...row, kind: 'old_kind' }]);
        const [message] = await readMessagesOfOrder(scope, 'order_1');
        expect(message?.label).toBe('old_kind');
    });

    it('of an order are those to the customer', async () => {
        await readMessagesOfOrder(scope, 'order_1');
        expect(system.listMessages.mock.calls[0]?.[0]).toEqual({
            place: null,
            subject: 'order:order_1',
        });
    });
});

describe('jobs for staff', () => {
    it('show the last run, the last good run and jobs that never ran', async () => {
        loadJobs.mockResolvedValue([
            { config: { name: 'messages' }, times: '* * * * *' },
            { config: { name: 'clean-up' }, times: '04:00' },
        ]);
        system.lastJobRuns.mockResolvedValue([
            runAt('messages', '2027-01-09T11:58:00.000Z', true),
            runAt('messages', '2027-01-09T11:59:00.000Z', false),
        ]);
        const [messages, cleanUp] = await readJobs(scope);
        expect(messages).toMatchObject({
            lastGoodRun: { turn: '2027-01-09T11:58:00.000Z' },
            lastRun: { complete: false, error: 'Error' },
            name: 'messages',
            times: '* * * * *',
        });
        expect(cleanUp).toEqual({
            lastGoodRun: null,
            lastRun: null,
            name: 'clean-up',
            times: '04:00',
        });
    });
});
