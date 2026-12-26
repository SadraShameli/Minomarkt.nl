import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { telegram } from '../../../../../../../../src/api/rules/telegram.ts';
import { POST } from '../../../../../../../../src/api/wp-json/mino/v1/telegram/webhook/[channel]/route.ts';

const { readBots, readKey, run } = vi.hoisted(() => ({
    readBots: vi.fn(),
    readKey: vi.fn(),
    run: vi.fn(),
}));

vi.mock(
    '../../../../../../../../src/modules/system/settings/read.ts',
    () => ({ readKey }),
);
vi.mock('../../../../../../../../src/telegram/connection.ts', () => ({
    readBots,
}));
vi.mock(
    '../../../../../../../../src/workflows/telegram/save-telegram-update.ts',
    () => ({ saveTelegramUpdate: () => ({ run }) }),
);

const SECRET = 'invented-secret';
const UPDATE = { message: { text: '/open' }, update_id: 7 };

async function post({
    body = UPDATE,
    channel = 'kitchen',
    secret = SECRET,
}: {
    body?: unknown;
    channel?: string;
    secret?: string;
} = {}): Promise<number | undefined> {
    const sendStatus = vi.fn<(status: number) => void>();
    await POST(
        {
            body,
            get: () => secret,
            params: { channel },
            scope: {},
        } as unknown as MedusaRequest,
        { sendStatus } as unknown as MedusaResponse,
    );
    return sendStatus.mock.calls[0]?.[0];
}

beforeEach(() => {
    vi.resetAllMocks();
    readBots.mockResolvedValue([{ id: 'kitchen' }]);
    readKey.mockResolvedValue({ ok: true, value: SECRET });
});

describe("Telegram's address", () => {
    it('is open for a machine with its secret header', () => {
        expect(telegram.rules).toContainEqual(
            expect.objectContaining({
                address: '/wp-json/mino/v1/telegram/webhook/:channel',
                proof: {
                    name: 'x-telegram-bot-api-secret-token',
                    place: 'header',
                },
                role: 'machine',
            }),
        );
    });

    it('answers after the message is saved', async () => {
        expect(await post()).toBe(200);
        expect(run).toHaveBeenCalledExactlyOnceWith({
            input: { bot: 'kitchen', content: UPDATE, number: 7 },
        });
    });

    it.each(['wrong', ''])('refuses the secret "%s"', async (secret) => {
        await expect(post({ secret })).rejects.toMatchObject({
            type: 'unauthorized',
        });
        expect(run).not.toHaveBeenCalled();
    });

    it('tells nobody that a channel does not exist or is off', async () => {
        expect(await post({ channel: 'office', secret: 'wrong' })).toBe(200);
        expect(run).not.toHaveBeenCalled();
    });

    it('lets Telegram send again when the secret cannot be read', async () => {
        readKey.mockResolvedValue({ ok: false, reason: 'unreadable' });
        expect(await post()).toBe(503);
    });

    it('lets Telegram send again when saving fails', async () => {
        run.mockRejectedValue(new Error('invented fault'));
        await expect(post()).rejects.toThrow('invented fault');
    });

    it('refuses something that is no message', async () => {
        await expect(post({ body: { text: 'a' } })).rejects.toThrow();
        expect(run).not.toHaveBeenCalled();
    });
});
