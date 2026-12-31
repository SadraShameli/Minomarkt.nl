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
        system.listMessages
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce(ids.map((id) => ({ id })));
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

    it('delivers Telegram before a delayed mail query finishes', async () => {
        let finish: () => void = () => undefined;
        const mail = new Promise<never[]>((resolve) => {
            finish = () => resolve([]);
        });
        system.listMessages
            .mockResolvedValueOnce([{ id: 'chat' }])
            .mockReturnValueOnce(mail);
        const delivery = sendDueMessages(scope);
        await vi.waitFor(() =>
            expect(run).toHaveBeenCalledWith(scope, { messageId: 'chat' }),
        );
        finish();
        await delivery;
    });

    it('starts Telegram first even with a full mail backlog', async () => {
        const mail = Array.from({ length: 200 }, (_, id) => ({
            id: `mail_${id}`,
        }));
        system.listMessages.mockImplementation(
            async ({ channel }: { channel: string[] }) =>
                channel.includes('telegram') ? [{ id: 'chat' }] : mail,
        );
        expect(await sendDueMessages(scope)).toMatchObject({ found: 201 });
        expect(run).toHaveBeenNthCalledWith(1, scope, { messageId: 'chat' });
        expect(run).toHaveBeenCalledTimes(201);
    });

    it('still sends Telegram if reading the other batch fails', async () => {
        system.listMessages
            .mockResolvedValueOnce([{ id: 'chat' }])
            .mockRejectedValueOnce(new Error('mail queue unavailable'));
        await expect(sendDueMessages(scope)).rejects.toThrow(
            'Not every message',
        );
        expect(run).toHaveBeenCalledExactlyOnceWith(scope, {
            messageId: 'chat',
        });
    });

    it('goes on after a fault and says that it failed', async () => {
        system.listMessages
            .mockResolvedValueOnce([{ id: 'a' }])
            .mockResolvedValueOnce([{ id: 'b' }]);
        run.mockRejectedValueOnce(new Error('invented fault'));
        await expect(sendDueMessages(scope)).rejects.toThrow(
            'Not every message',
        );
        expect(run).toHaveBeenCalledTimes(2);
        expect(followSms).toHaveBeenCalledOnce();
    });
});
