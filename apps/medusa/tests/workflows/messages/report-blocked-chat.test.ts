import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { matching } from '@minomarkt/medusa/tests/matching';
import { beforeEach, expect, it, vi } from 'vitest';

import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import { clearBlockedChat } from '~/workflows/messages/clear-blocked-chat';
import { reportBlockedChat } from '~/workflows/messages/report-blocked-chat';

const { raise } = vi.hoisted(() => ({ raise: vi.fn() }));

vi.mock('~/workflows/messages/raise-alert', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const step = sdk.createStep(
        'raise-alert',
        async (input: Record<string, unknown>) => {
            raise(input);
            return new sdk.StepResponse(undefined);
        },
    );
    return {
        raiseAlert: (kind: unknown, subject: unknown, values: unknown) =>
            step({ kind, subject, values }),
    };
});

interface Chat {
    readonly bot: string;
    readonly chat_id: string;
    readonly id: string;
    readonly label: string;
    last_fault: string | null;
}

let chats: Chat[] = [];

const scope = createMedusaContainer();
scope.register(
    TELEGRAM_MODULE,
    asValue({
        listTelegramChats: async (wanted: Partial<Chat>) =>
            chats
                .filter((chat) =>
                    Object.entries({ ...chat, ...wanted }).every(
                        ([name, value]) => chat[name as keyof Chat] === value,
                    ),
                )
                .map((chat) => ({ ...chat })),
        updateTelegramChats: async (
            change: Pick<Chat, 'id' | 'last_fault'>,
        ) => {
            const chat = chats.find(({ id }) => id === change.id);
            if (chat) {
                chat.last_fault = change.last_fault;
            }
        },
    }),
);

const INPUT = { bot: 'shop', chat: '-1001' };

function startWith(last_fault: string | null): void {
    chats = [
        {
            bot: 'shop',
            chat_id: '-1001',
            id: 'tgchat_1',
            label: 'Invented group',
            last_fault,
        },
    ];
}

beforeEach(() => {
    raise.mockReset();
    startWith(null);
});

it.each([null, 'another fault'])(
    'marks a chat with the fault %s and raises one alert',
    async (fault) => {
        startWith(fault);
        await reportBlockedChat(scope).run({ input: INPUT });
        await reportBlockedChat(scope).run({ input: INPUT });
        expect(chats[0]?.last_fault).toBe('bot_blocked');
        expect(raise).toHaveBeenCalledExactlyOnceWith({
            kind: 'bot_blocked',
            subject: {
                id: matching(
                    expect.stringMatching(/^tgchat_1:\d{4}-\d{2}-\d{2}$/),
                ),
                type: 'telegram_chat',
            },
            values: { chat: 'Invented group' },
        });
    },
);

it('raises again when the chat worked in between', async () => {
    await reportBlockedChat(scope).run({ input: INPUT });
    await clearBlockedChat(scope).run({ input: INPUT });
    expect(chats[0]?.last_fault).toBeNull();
    await reportBlockedChat(scope).run({ input: INPUT });
    expect(raise).toHaveBeenCalledTimes(2);
});

it('leaves another fault alone after a sent alert', async () => {
    startWith('another fault');
    await clearBlockedChat(scope).run({ input: INPUT });
    expect(chats[0]?.last_fault).toBe('another fault');
});

it('raises nothing after the alert that the bot was removed', async () => {
    startWith('bot_removed');
    await reportBlockedChat(scope).run({ input: INPUT });
    expect(raise).not.toHaveBeenCalled();
    expect(chats[0]?.last_fault).toBe('bot_removed');
});

it('raises nothing for a chat that the shop does not know', async () => {
    chats = [];
    await reportBlockedChat(scope).run({ input: INPUT });
    expect(raise).not.toHaveBeenCalled();
});

it('puts the earlier fault back when the alert fails', async () => {
    startWith('another fault');
    raise.mockImplementation(() => {
        throw new Error('invented fault');
    });
    await expect(
        reportBlockedChat(scope).run({ input: INPUT }),
    ).rejects.toThrow('invented fault');
    expect(chats[0]?.last_fault).toBe('another fault');
});
