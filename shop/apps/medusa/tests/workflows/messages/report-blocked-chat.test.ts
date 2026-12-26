import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { beforeEach, expect, it, vi } from 'vitest';

import { TELEGRAM_MODULE } from '../../../src/modules/telegram/index.ts';
import { reportBlockedChat } from '../../../src/workflows/messages/report-blocked-chat.ts';

const { raise } = vi.hoisted(() => ({ raise: vi.fn() }));

vi.mock('../../../src/workflows/messages/raise-alert.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep('raise-alert', async (input: unknown) => {
        raise(input);
        return new sdk.StepResponse(undefined);
    });
    return {
        raiseAlert: (kind: unknown, subject: unknown, values: unknown) =>
            step({ kind, subject, values }),
    };
});

const listTelegramChats = vi.fn();
const updateTelegramChats = vi.fn(async () => undefined);
const scope = createMedusaContainer();
scope.register(
    TELEGRAM_MODULE,
    asValue({ listTelegramChats, updateTelegramChats }),
);

const INPUT = { bot: 'shop', chat: '-1001' };

beforeEach(() => {
    vi.clearAllMocks();
    raise.mockReset();
});

it('marks the chat and raises one alert that names it', async () => {
    listTelegramChats.mockResolvedValue([
        { id: 'tgchat_1', label: 'Invented group' },
    ]);
    await reportBlockedChat(scope).run({ input: INPUT });
    expect(updateTelegramChats).toHaveBeenCalledWith({
        id: 'tgchat_1',
        last_fault: 'bot_blocked',
    });
    expect(raise).toHaveBeenCalledExactlyOnceWith({
        kind: 'bot_blocked',
        subject: {
            id: expect.stringMatching(/^tgchat_1:\d{4}-\d{2}-\d{2}$/),
            type: 'telegram_chat',
        },
        values: { chat: 'Invented group' },
    });
});

it('stays silent for a chat that is already marked', async () => {
    listTelegramChats.mockResolvedValue([]);
    await reportBlockedChat(scope).run({ input: INPUT });
    expect(listTelegramChats).toHaveBeenCalledWith({
        bot: 'shop',
        chat_id: '-1001',
        last_fault: null,
    });
    expect(updateTelegramChats).not.toHaveBeenCalled();
    expect(raise).not.toHaveBeenCalled();
});

it('takes the mark away when the alert fails', async () => {
    listTelegramChats.mockResolvedValue([
        { id: 'tgchat_1', label: 'Invented group' },
    ]);
    raise.mockImplementation(() => {
        throw new Error('invented fault');
    });
    await expect(
        reportBlockedChat(scope).run({ input: INPUT }),
    ).rejects.toThrow('invented fault');
    expect(updateTelegramChats).toHaveBeenLastCalledWith({
        id: 'tgchat_1',
        last_fault: null,
    });
});
