import { matching } from '@minomarkt/medusa/tests/matching';
import {
    checkText,
    FORUM_CHAT,
    startTelegram,
} from '@minomarkt/tests/telegram/pretend/server';
import { Api } from 'grammy';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const TOKEN = '7:invented-token';

let received: { body: Record<string, unknown>; secret: string | null }[];
let answers: number[];
let shop: ReturnType<typeof startShop>;
let pretend: ReturnType<typeof startTelegram>;
let api: Api;

function startShop() {
    return Bun.serve({
        fetch: async (request) => {
            received.push({
                body: (await request.json()) as Record<string, unknown>,
                secret: request.headers.get('x-telegram-bot-api-secret-token'),
            });
            return new Response(null, { status: answers.shift() ?? 200 });
        },
        hostname: '127.0.0.1',
        port: 0,
    });
}

beforeEach(async () => {
    received = [];
    answers = [];
    shop = startShop();
    pretend = startTelegram({ port: 0 });
    api = new Api(TOKEN, { apiRoot: pretend.address });
    await api.setWebhook(`http://127.0.0.1:${shop.port}/`, {
        secret_token: 'secret',
    });
});

afterEach(async () => {
    await pretend.stop();
    await shop.stop(true);
});

describe('the pretend Telegram', () => {
    it('keeps a message, takes a tap and changes the message', async () => {
        const { message_id } = await api.sendMessage(FORUM_CHAT, '<b>A</b>', {
            parse_mode: 'HTML',
            reply_markup: {
                inline_keyboard: [[{ callback_data: '2:d:::', text: 'x' }]],
            },
        });
        await pretend.telegram.act({
            action: 'tap',
            data: '2:d:::',
            messageId: message_id,
            userId: 1001,
        });
        expect(received).toHaveLength(1);
        expect(received[0]).toMatchObject({
            body: {
                callback_query: { data: '2:d:::', from: { id: 1001 } },
                update_id: matching(expect.any(Number)),
            },
            secret: 'secret',
        });
        await api.editMessageText(FORUM_CHAT, message_id, 'B');
        expect(pretend.telegram.messages.get(message_id)?.text).toBe('B');
        await expect(
            api.editMessageText(FORUM_CHAT, message_id, 'B'),
        ).rejects.toMatchObject({ error_code: 400 });
    });

    it('sends typed text again until the shop takes it', async () => {
        answers = [500];
        await pretend.telegram.act({
            action: 'type',
            chatId: '1001',
            text: '/open nu',
            userId: 1001,
        });
        expect(pretend.telegram.state().waiting).toBe(1);
        await pretend.telegram.sendWaiting();
        expect(received).toHaveLength(2);
        expect(received[1]?.body).toMatchObject({
            message: {
                chat: { id: 1001, type: 'private' },
                entities: [{ length: 5, offset: 0, type: 'bot_command' }],
                text: '/open nu',
            },
        });
    });

    it('makes topics, and misses them after they are removed', async () => {
        const { message_thread_id } = await api.createForumTopic(
            FORUM_CHAT,
            'Meldingen',
        );
        const send = () =>
            api.sendMessage(FORUM_CHAT, 'a', { message_thread_id });
        await send();
        await pretend.telegram.act({
            action: 'removeTopics',
            chatId: FORUM_CHAT,
        });
        await expect(send()).rejects.toMatchObject({
            description: 'Bad Request: message thread not found',
        });
    });

    it('refuses a chat that nobody opened', async () => {
        await expect(api.sendMessage(1003, 'a')).rejects.toMatchObject({
            error_code: 403,
        });
    });

    it.each([
        ['down', { error_code: 502 }],
        ['wait', { error_code: 429, parameters: { retry_after: 5 } }],
    ] as const)('can be %s', async (mode, answer) => {
        await pretend.telegram.act({ action: 'mode', mode });
        await expect(api.getMe()).rejects.toMatchObject(answer);
    });
});

describe('the rules of Telegram', () => {
    it.each(['<b>a', '<b><i>a</b></i>', '<p>a</p>', 'x'.repeat(4097)])(
        'refuse a wrong text',
        (text) => {
            expect(() => checkText(text)).toThrow('Bad Request');
        },
    );

    it('count without tags', () => {
        expect(() => checkText(`<b>${'&amp;'.repeat(4096)}</b>`)).not.toThrow();
    });
});
