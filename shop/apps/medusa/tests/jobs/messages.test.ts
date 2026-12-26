import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendDueMessages } from '../../src/jobs/messages.ts';

const { followSms, run } = vi.hoisted(() => ({
    followSms: vi.fn(),
    run: vi.fn<
        (options: { input: { messageId: string } }) => Promise<void>
    >(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));
vi.mock('../../src/workflows/messages/follow-sms.ts', () => ({ followSms }));
vi.mock('../../src/workflows/messages/send-message.ts', () => ({
    sendMessage: () => ({ run }),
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
        expect(
            run.mock.calls.map(([{ input }]) => input.messageId).toSorted(),
        ).toEqual(ids.toSorted());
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
