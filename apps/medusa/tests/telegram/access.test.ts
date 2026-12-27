import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Notice, StrangerText } from '@minomarkt/emails/chat/texts';
import { matching } from '@minomarkt/medusa/tests/matching';
import { Role } from '@minomarkt/shared/values/people';
import { captureException } from '@sentry/bun';
import { Api, Composer } from 'grammy';
import type { Update } from 'grammy/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { countAttempt } from '~/api/limits/count';
import { readProblem } from '~/lib/problem';
import { logView, writeLog, writeRefused } from '~/modules/staff/access/log';
import { readTelegramPerson } from '~/modules/staff/access/telegram-person';
import { TelegramRefusal } from '~/modules/staff/access/telegram-refusal';
import { openPersonal, requireLowestRole } from '~/telegram/access';
import { makeBot } from '~/telegram/bot';
import type { ShopContext } from '~/telegram/context';
import { noteArrival } from '~/telegram/late';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('~/api/limits/count', () => ({ countAttempt: vi.fn() }));
vi.mock('~/modules/staff/access/telegram-person', () => ({
    readTelegramPerson: vi.fn(),
}));
vi.mock('~/modules/staff/access/log', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    logView: vi.fn(),
    writeLog: vi.fn(),
    writeRefused: vi.fn(),
}));

const TOKEN = '1:invented-token';
const BOT = 'kitchen';
const ME = {
    first_name: 'Mino',
    id: 1,
    is_bot: true,
    username: 'mino_example_bot',
};
const PERSON = {
    email: null,
    id: 'staff_1',
    name: 'Invented Person',
    role: Role.Staff,
    secondStepDone: true,
    telegramNumbers: ['1001'],
    userId: 'user_1',
};
const from = { first_name: 'Invented', id: 1001, is_bot: false };
const OWN_CHAT = { first_name: 'Invented', id: 1001, type: 'private' };
const GROUP = { id: -100, title: 'Invented', type: 'supergroup' };

const scope = {
    resolve: () => ({
        listTelegramChats: async () => [],
        listTelegramSessions: async () => [],
    }),
} as unknown as MedusaContainer;
const call = vi.fn<(method: string, payload: object) => void>();
const work = vi.fn<(context: ShopContext) => Promise<void>>();

async function receive(given: object, arrivedAt = new Date()): Promise<void> {
    const update = { update_id: 7, ...given } as Update;
    noteArrival(update, arrivedAt);
    const api = new Api(TOKEN);
    api.config.use(async (_, method, payload) => {
        call(method, payload);
        return { ok: true, result: method === 'getMe' ? ME : true } as never;
    });
    const handlers = new Composer<ShopContext>();
    handlers.use((context) => work(context));
    const bot = await makeBot(
        scope,
        { api, bot: BOT, client: {}, token: TOKEN },
        handlers,
    );
    call.mockClear();
    await bot.handleUpdate(update);
}

function typed(text: string, chat: object = OWN_CHAT) {
    const command = /^\/\S+/.exec(text)?.[0];
    return {
        message: {
            chat,
            date: 1,
            entities: command
                ? [{ length: command.length, offset: 0, type: 'bot_command' }]
                : [],
            from,
            message_id: 5,
            text,
        },
    };
}

function tapped(data: string, chat: object = GROUP) {
    return {
        callback_query: {
            chat_instance: '1',
            data,
            from,
            id: 'tap_1',
            message: { chat, date: 1, message_id: 5, text: 'Kaart' },
        },
    };
}

function methods(): string[] {
    return call.mock.calls.map(([method]) => method);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(countAttempt).mockResolvedValue({
        allowed: true,
        waitSeconds: 0,
    });
    vi.mocked(readTelegramPerson).mockResolvedValue({
        person: PERSON,
        refusal: null,
    });
});

describe('a linked person in a chat that is on', () => {
    it('reaches the command, with its words', async () => {
        await receive(typed('/Bestelling@Mino_example_bot  1234 ', GROUP));
        expect(readTelegramPerson).toHaveBeenCalledWith(
            scope,
            '-100',
            '1001',
            BOT,
        );
        expect(work.mock.calls[0]?.[0].shop).toMatchObject({
            asked: { kind: 'command', name: 'bestelling', words: '1234' },
            bot: BOT,
            person: PERSON,
        });
        expect(writeLog).not.toHaveBeenCalled();
    });

    it('is read again at every message', async () => {
        await receive(typed('/menu'));
        vi.mocked(readTelegramPerson).mockResolvedValue({
            person: null,
            refusal: TelegramRefusal.NotLinked,
        });
        await receive(tapped('2:a:os:1234.ready:'));
        expect(work).toHaveBeenCalledOnce();
    });

    it('gets an answer to every tap, once', async () => {
        await receive(tapped('2:s:op::'));
        expect(methods()).toEqual(['answerCallbackQuery']);
        call.mockClear();
        work.mockImplementation(async (context) => {
            await context.answerCallbackQuery('Klaar');
        });
        await receive(tapped('2:s:op::'));
        expect(methods()).toEqual(['answerCallbackQuery']);
    });
});

describe('who gets no screen', () => {
    beforeEach(() => {
        vi.mocked(readTelegramPerson).mockResolvedValue({
            person: null,
            refusal: TelegramRefusal.NotLinked,
        });
    });

    it('shows a stranger in an own chat only their number', async () => {
        await receive(typed('/start'));
        expect(call).toHaveBeenCalledExactlyOnceWith(
            'sendMessage',
            expect.objectContaining({
                chat_id: 1001,
                text: [
                    `<b>${StrangerText.Title}</b>`,
                    '',
                    `${StrangerText.Number}<code>1001</code>`,
                    StrangerText.WhatToDo,
                ].join('\n'),
            }),
        );
        expect(work).not.toHaveBeenCalled();
        expect(writeLog).toHaveBeenCalledOnce();
    });

    it.each([
        ['a command in a group', typed('/open', GROUP), []],
        ['typed text', typed('hallo'), []],
        ['a tap', tapped('2:s:op::'), ['answerCallbackQuery']],
    ])('gives a stranger nothing for %s', async (_, update, answers) => {
        await receive(update);
        expect(methods()).toEqual(answers);
        expect(work).not.toHaveBeenCalled();
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({
                action: 'chat.message',
                details: {
                    isPrivate: matching(expect.any(Boolean)),
                    reason: TelegramRefusal.NotLinked,
                },
                key: 'chat-message:kitchen:7',
                result: 'refused',
                subject: null,
            }),
        );
    });

    it.each([
        ['group', GROUP],
        ['own chat', OWN_CHAT],
    ])('gives nothing in a %s that is off', async (_, chat) => {
        vi.mocked(readTelegramPerson).mockResolvedValue({
            person: null,
            refusal: TelegramRefusal.ChatOff,
        });
        await receive(typed('/open', chat));
        expect(call).not.toHaveBeenCalled();
        expect(writeLog).toHaveBeenCalledOnce();
    });

    it('stops answering and writing when a stranger goes on', async () => {
        vi.mocked(countAttempt).mockResolvedValue({
            allowed: false,
            waitSeconds: 60,
        });
        await receive(typed('/start'));
        expect(call).not.toHaveBeenCalled();
        expect(writeLog).not.toHaveBeenCalled();
    });

    it.each([
        ['a command for another bot', typed('/open@other_bot', GROUP)],
        ['talk in a group', typed('hallo', GROUP)],
        ['a message without text', { message: { chat: GROUP, from } }],
        ['a changed message', { edited_message: typed('/open').message }],
    ])('passes over %s without a line', async (_, update) => {
        await receive(update);
        expect(readTelegramPerson).not.toHaveBeenCalled();
        expect(call).not.toHaveBeenCalled();
        expect(writeLog).not.toHaveBeenCalled();
    });
});

describe('the limits', () => {
    beforeEach(() => {
        vi.mocked(countAttempt).mockResolvedValue({
            allowed: false,
            waitSeconds: 60,
        });
    });

    it.each([
        ['counter_work', '/open', typed('/open')],
        ['counter_work', 'os', tapped('2:a:os:1234.ready:')],
        ['counter_work', 'ox', tapped('2:c:ox:invented:')],
        ['admin_interaction', '/webhook', typed('/webhook')],
    ])('count %s for %s, per person', async (limit, name, update) => {
        await receive(update);
        expect(countAttempt).toHaveBeenCalledExactlyOnceWith(
            limit,
            `staff_1|telegram|${name}`,
        );
        expect(work).not.toHaveBeenCalled();
        expect(JSON.stringify(call.mock.calls)).toContain(Notice.TooMany);
    });

    it.each(['2:s:op::2', '2:x:ox:invented:', '2:d:::'])(
        'do not count the button %s',
        async (data) => {
            await receive(tapped(data));
            expect(countAttempt).not.toHaveBeenCalled();
            expect(work).toHaveBeenCalledOnce();
        },
    );
});

describe('a message that waited more than ten minutes', () => {
    it('changes nothing and says so', async () => {
        const arrivedAt = new Date(Date.now() - 11 * 60_000);
        await receive(tapped('2:a:os:1234.ready:', OWN_CHAT), arrivedAt);
        expect(work).not.toHaveBeenCalled();
        expect(countAttempt).not.toHaveBeenCalled();
        expect(call).toHaveBeenCalledWith(
            'editMessageText',
            expect.objectContaining({ text: Notice.TooLate }),
        );
    });
});

describe('a screen with a role', () => {
    const shop = { person: PERSON, scope };

    it('is refused with a line when the role is too low', async () => {
        const error = await requireLowestRole(
            shop,
            Role.Owner,
            ScreenCode.Admin,
        ).catch((error: unknown) => error);
        expect(readProblem(error)?.code).toBe('not_allowed');
        expect(writeRefused).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({ staffId: 'staff_1' }),
            expect.objectContaining({
                details: { problem: 'not_allowed' },
                subject: 'ad',
            }),
        );
    });

    it.each([
        ['counter_view', ScreenCode.Order, 'oc'],
        ['admin_personal_data', ScreenCode.Customer, 'cu'],
    ])('is counted as %s and written down', async (limit, code, screen) => {
        await openPersonal(shop, code, 'subject_1');
        expect(countAttempt).toHaveBeenCalledExactlyOnceWith(
            limit,
            `staff_1|telegram|${screen}`,
        );
        expect(logView).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({ screen, subject: 'subject_1' }),
        );
    });
});

describe('an unexpected error', () => {
    it('gives one sentence and the menu, only to who asked', async () => {
        work.mockRejectedValue(new Error('invented fault'));
        await receive(typed('/open', GROUP));
        expect(call).toHaveBeenCalledExactlyOnceWith(
            'sendMessage',
            expect.objectContaining({
                chat_id: -100,
                ephemeral_message_parameters: { receiver_user_id: 1001 },
                text: Notice.Failed,
            }),
        );
        expect(JSON.stringify(call.mock.calls)).toContain('2:s:hm::');
        expect(captureException).toHaveBeenCalledOnce();
    });
});
