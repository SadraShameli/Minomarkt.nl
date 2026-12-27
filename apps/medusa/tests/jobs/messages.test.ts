import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendDueMessages } from '~/jobs/messages';

const { followSms, run } = vi.hoisted(() => ({
    followSms: vi.fn(),
    run: vi.fn<
        (scope: unknown, input: { messageId: string }) => Promise<void>
    >(),
}));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: (job: object) => Object.assign(vi.fn(), { config: job }),
}));
vi.mock('~/workflows/messages/follow-sms', () => ({ followSms }));
vi.mock('~/workflows/messages/send-message', () => ({
    sendOneMessage: run,
}));

const system = { emptySentMessages: vi.fn(), listMessages: vi.fn() };
const scope = { resolve: () => system } as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    followSms.mockResolvedValue(0);
});

describe('the job messages', () => {
    it('sends every message that waits once', async () => {
        const ids = Array.from({ length: 12 }, (_, index) => `msg_${index}`);
        system.listMessages.mockResolvedValue(ids.map((id) => ({ id })));
        expect(await sendDueMessages(scope)).toEqual({
            followed: 0,
            found: 12,
        });
        expect(run).toHaveBeenCalledTimes(ids.length);
        expect(
            new Set(
                run.mock.calls.map(([, { messageId }]): unknown => messageId),
            ),
        ).toEqual(new Set(ids));
        expect(followSms).toHaveBeenCalledOnce();
        expect(system.emptySentMessages).toHaveBeenCalledOnce();
    });

    it('goes on after a fault and says that it failed', async () => {
        system.listMessages.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
        run.mockRejectedValueOnce(new Error('invented fault'));
        await expect(sendDueMessages(scope)).rejects.toThrow(
            'Not every message',
        );
        expect(run).toHaveBeenCalledTimes(2);
        expect(followSms).toHaveBeenCalledOnce();
    });
});
