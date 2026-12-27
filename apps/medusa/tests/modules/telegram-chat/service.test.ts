import { captureError } from '@minomarkt/observability/logger';
import type * as Grammy from 'grammy';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { keepMessage } from '~/lib/kept-message';
import { readSendFault } from '~/lib/sending';
import { readKey } from '~/modules/system/settings/read';
import { TelegramChatService } from '~/modules/telegram-chat/service';

const { answer, clear, place, report } = vi.hoisted(() => {
    const place: { TELEGRAM_API_ROOT?: string } = {};
    return {
        place,
        clear: vi.fn(),
        answer: vi.fn<
            (url: string, init: { body: string }) => Promise<Response>
        >(),
        report: vi.fn(),
    };
});

vi.mock('@medusajs/framework', () => ({ container: {} }));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

vi.mock('grammy', async (importOriginal) => {
    const grammy = await importOriginal<typeof Grammy>();
    return {
        ...grammy,
        Api: class extends grammy.Api {
            constructor(token: string, options: object) {
                super(token, { ...options, fetch: answer as never });
            }
        },
    };
});

vi.mock('~/environment', () => ({
    readEnvironment: () => place,
}));

vi.mock('~/lib/kept-message', () => ({ keepMessage: vi.fn() }));

vi.mock('~/modules/system/settings/read', () => ({
    readKey: vi.fn(),
}));

vi.mock('~/workflows/messages/report-blocked-chat', () => ({
    reportBlockedChat: () => ({ run: report }),
}));

vi.mock('~/workflows/messages/clear-blocked-chat', () => ({
    clearBlockedChat: () => ({ run: clear }),
}));

const CHAT = '-1001';
const TOKEN = '1:invented-token';
const ALERT = {
    channel: 'telegram',
    content: {
        buttons: [
            [
                { style: 'success', text: 'Start', data: 'order:start:1' },
                { text: 'Open', url: 'https://staff.example.test/1' },
            ],
        ],
        text: '<b>Nieuwe bestelling</b>',
    },
    provider_data: {
        bot: 'shop',
        isProtected: true,
        isSilent: true,
        key: 'alert:order_new:order_1:event_1:tgchat_1',
        message: 'msg_1',
        topic: 7,
    },
    template: 'order_new',
    to: CHAT,
};

const service = new TelegramChatService();

function sent(id = 55): Response {
    return Response.json({ ok: true, result: { message_id: id } });
}

function refusal(
    error_code: number,
    description: string,
    parameters: object = {},
): Response {
    return Response.json(
        { description, error_code, ok: false, parameters },
        { status: error_code },
    );
}

function payloads(): Record<string, unknown>[] {
    return answer.mock.calls.map(([, { body }]) =>
        z.record(z.string(), z.unknown()).parse(JSON.parse(body)),
    );
}

async function faultOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (error: unknown) => error,
    );
    expect(String(error)).not.toContain(CHAT);
    expect(String(error)).not.toContain(TOKEN);
    expect(String(error)).not.toContain('Nieuwe bestelling');
    return readSendFault(error);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubEnv('TEST_RECEIVERS', '');
    vi.mocked(readKey).mockResolvedValue({ ok: true, value: TOKEN });
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

describe('sending', () => {
    it('sends text, buttons, topic and silence to one chat', async () => {
        answer.mockResolvedValue(sent());
        expect(await service.send(ALERT)).toEqual({ id: '55' });
        expect(readKey).toHaveBeenCalledWith('telegram', 'shop:token');
        expect(answer.mock.calls[0]?.[0]).toMatch(/\/sendMessage$/);
        expect(payloads()).toEqual([
            {
                chat_id: CHAT,
                disable_notification: true,
                link_preview_options: { is_disabled: true },
                message_thread_id: 7,
                parse_mode: 'HTML',
                protect_content: true,
                reply_markup: {
                    inline_keyboard: [
                        [
                            {
                                callback_data: 'order:start:1',
                                style: 'success',
                                text: 'Start',
                            },
                            {
                                text: 'Open',
                                url: 'https://staff.example.test/1',
                            },
                        ],
                    ],
                },
                text: '<b>Nieuwe bestelling</b>',
            },
        ]);
    });

    it('leaves buttons and topic out when there are none', async () => {
        answer.mockResolvedValue(sent());
        const plain = {
            ...ALERT,
            content: { ...ALERT.content, buttons: [] },
            provider_data: { ...ALERT.provider_data, topic: null },
        };
        await service.send(plain);
        expect(payloads()[0]).not.toHaveProperty('reply_markup');
        expect(payloads()[0]).not.toHaveProperty('message_thread_id');
    });

    it('takes an old mark away, and stays sent when that fails', async () => {
        answer.mockResolvedValue(sent());
        clear.mockRejectedValue(new Error('invented fault'));
        expect(await service.send(ALERT)).toEqual({ id: '55' });
        expect(clear).toHaveBeenCalledExactlyOnceWith({
            input: { bot: 'shop', chat: CHAT },
        });
        expect(captureError).toHaveBeenCalledOnce();
        expect(report).not.toHaveBeenCalled();
    });

    it('uses the group itself when its topic is gone', async () => {
        answer.mockResolvedValueOnce(
            refusal(400, 'Bad Request: message thread not found'),
        );
        answer.mockResolvedValueOnce(sent());
        expect(await service.send(ALERT)).toEqual({ id: '55' });
        expect(payloads()[1]).not.toHaveProperty('message_thread_id');
    });

    it('follows a group to its new number', async () => {
        answer.mockResolvedValueOnce(
            refusal(400, 'Bad Request: group chat was upgraded', {
                migrate_to_chat_id: -1002,
            }),
        );
        answer.mockResolvedValueOnce(sent());
        expect(await service.send(ALERT)).toEqual({ id: '55' });
        expect(payloads()[1]).toMatchObject({ chat_id: '-1002' });
    });
});

describe('an answer of Telegram', () => {
    it.each([
        [401, 'Unauthorized', 'key_refused'],
        [404, 'Not Found', 'key_refused'],
        [400, "Bad Request: can't parse entities", 'rejected'],
        [500, 'Internal Server Error', 'no_answer'],
    ])('%i %s is %s', async (status, description, name) => {
        answer.mockResolvedValue(refusal(status, description));
        expect(await faultOf(service.send(ALERT))).toMatchObject({
            name,
            status,
        });
        expect(answer).toHaveBeenCalledOnce();
        expect(report).not.toHaveBeenCalled();
    });

    it.each([
        [403, 'Forbidden: bot was blocked by the user'],
        [403, 'Forbidden: bot was kicked from the supergroup chat'],
        [400, 'Bad Request: chat not found'],
        [400, 'Bad Request: not enough rights to send text messages'],
        [400, 'Bad Request: CHAT_WRITE_FORBIDDEN'],
    ])('%i %s is reported once', async (status, description) => {
        answer.mockResolvedValue(refusal(status, description));
        expect(await faultOf(service.send(ALERT))).toMatchObject({
            isFinal: true,
            name: 'receiver_blocked',
        });
        expect(report).toHaveBeenCalledExactlyOnceWith({
            input: { bot: 'shop', chat: CHAT },
        });
    });

    it('keeps its name when the report itself fails', async () => {
        answer.mockResolvedValue(refusal(403, 'Forbidden: blocked'));
        report.mockRejectedValue(new Error('invented fault'));
        expect(await faultOf(service.send(ALERT))).toMatchObject({
            name: 'receiver_blocked',
        });
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('waits a short time inside the call', async () => {
        vi.useFakeTimers();
        answer.mockResolvedValueOnce(
            refusal(429, 'Too Many Requests', { retry_after: 5 }),
        );
        answer.mockResolvedValueOnce(sent());
        const work = service.send(ALERT);
        await vi.advanceTimersByTimeAsync(5000);
        expect(await work).toEqual({ id: '55' });
    });

    it('leaves a long wait to the next try', async () => {
        answer.mockResolvedValue(
            refusal(429, 'Too Many Requests', { retry_after: 300 }),
        );
        expect(await faultOf(service.send(ALERT))).toMatchObject({
            name: 'too_many',
            waitSeconds: 300,
        });
        expect(answer).toHaveBeenCalledOnce();
    });

    it('does not send again by itself without an answer', async () => {
        answer.mockRejectedValue(new Error('invented fault'));
        expect(await faultOf(service.send(ALERT))).toMatchObject({
            isFinal: false,
            mayBeSent: true,
            name: 'no_answer',
        });
        expect(answer).toHaveBeenCalledOnce();
    });
});

describe('the modes', () => {
    it('keeps the alert on the computer in local', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await service.send(ALERT)).toEqual({});
        expect(answer).not.toHaveBeenCalled();
        expect(keepMessage).toHaveBeenCalledWith('msg_1', {
            buttons: [
                { address: 'order:start:1', text: 'Start' },
                { address: 'https://staff.example.test/1', text: 'Open' },
            ],
            channel: 'telegram',
            html: null,
            kind: 'order_new',
            receiver: CHAT,
            subject: '',
            text: '<b>Nieuwe bestelling</b>',
        });
    });

    it('also shows the alert in the pretend Telegram', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        place.TELEGRAM_API_ROOT = 'http://127.0.0.1:5001';
        answer.mockResolvedValue(sent());
        expect(await service.send(ALERT)).toEqual({ id: '55' });
        expect(keepMessage).toHaveBeenCalledOnce();
        expect(answer.mock.calls[0]?.[0]).toMatch(
            /^http:\/\/127\.0\.0\.1:5001\//,
        );
        delete place.TELEGRAM_API_ROOT;
    });

    it('sends in test only to the chats of the list', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        expect(await faultOf(service.send(ALERT))).toMatchObject({
            name: 'held_back',
        });
        expect(answer).not.toHaveBeenCalled();
        vi.stubEnv('TEST_RECEIVERS', CHAT);
        answer.mockResolvedValue(sent());
        expect(await service.send(ALERT)).toEqual({ id: '55' });
    });

    it('waits for the key of the bot', async () => {
        vi.mocked(readKey).mockResolvedValue({ ok: false, reason: 'missing' });
        expect(await faultOf(service.send(ALERT))).toMatchObject({
            name: 'key_missing',
        });
    });
});
