import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    ChatService,
    type TelegramSettings,
} from '@minomarkt/shared/settings/telegram';
import { Role } from '@minomarkt/shared/values/people';
import { Api } from 'grammy';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STAFF_MODULE } from '~/modules/staff/index';
import { readKey } from '~/modules/system/settings/read';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import { COMMANDS } from '~/telegram/command-list';
import { setupScreen } from '~/telegram/commands/webhook';
import { connectBot, readBots } from '~/telegram/connection';
import { toText } from '~/telegram/screen-text';
import {
    commandsFor,
    reconnectWaitingBots,
    setUpBot,
    SetupWork,
    webhookAddress,
} from '~/telegram/setup';

vi.mock('~/environment', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: 'https://example.test/' }),
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));
vi.mock('~/telegram/connection', () => ({
    connectBot: vi.fn(),
    readBots: vi.fn(),
}));

interface Call {
    readonly method: string;
    readonly payload: Readonly<Record<string, unknown>>;
}

interface Refusal {
    readonly code: number;
    readonly text: string;
}

const BOT: TelegramSettings['bots'][number] = {
    enabled: true,
    id: 'kitchen',
    localWebhookUrl: '',
    type: ChatService.Telegram,
};
const ADDRESS = 'https://example.test/api/webhooks/telegram/kitchen';
const GROUP = '-1000000000001';
const FIVE = { alerts: 12, forms: 14, log: 15, orders: 11, reports: 13 };

let calls: Call[];
let chats: {
    chat_id: string;
    id: string;
    label: string;
    on: boolean;
    topics: Record<string, number> | null;
}[];
let refusals: Map<string, Refusal>;
let answers: Record<string, unknown>;

const telegram = {
    listTelegramChats: async () => chats,
    retrieveTelegramChat: async (id: string) =>
        chats.find((chat) => chat.id === id),
    updateTelegramChats: async (change: { id: string }) => {
        Object.assign(chats.find(({ id }) => id === change.id) ?? {}, change);
    },
};
const members = [
    { accounts: ['1001'], on: true, role: Role.Owner },
    { accounts: ['1002'], on: true, role: Role.Staff },
    { accounts: ['1003'], on: false, role: Role.Owner },
].map(({ accounts, ...member }) => ({
    ...member,
    accounts: accounts.map((telegram_user_id) => ({ telegram_user_id })),
    removed_at: null,
}));
const modules: Readonly<Record<string, unknown>> = {
    [Modules.LOCKING]: {
        execute: (_: string, work: () => Promise<unknown>) => work(),
    },
    [STAFF_MODULE]: { listStaffMembers: async () => members },
    [TELEGRAM_MODULE]: telegram,
};
const scope = {
    resolve: (name: string) => modules[name],
} as unknown as MedusaContainer;

function pretendApi(): Api {
    const api = new Api('1:invented-token');
    let thread = 20;
    api.config.use(async (_, method, payload) => {
        if (method === 'setWebhook') {
            answers.getWebhookInfo = { url: ADDRESS };
        }
        calls.push({ method, payload: { ...payload } });
        const refusal = refusals.get(method);
        if (refusal) {
            return {
                description: refusal.text,
                error_code: refusal.code,
                ok: false,
            } as never;
        }
        thread += 1;
        const result =
            method === 'createForumTopic'
                ? { message_thread_id: thread, name: 'a' }
                : (answers[method] ?? true);
        return { ok: true, result } as never;
    });
    return api;
}

function named(method: string): Call['payload'][] {
    return calls
        .filter((call) => call.method === method)
        .map(({ payload }) => payload);
}

afterEach(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    calls = [];
    refusals = new Map();
    answers = {
        getChat: { id: -1, is_forum: true, title: 'a', type: 'supergroup' },
        getChatMember: { can_manage_topics: true, status: 'administrator' },
        getMe: { id: 1 },
        getWebhookInfo: { url: ADDRESS },
    };
    chats = [
        {
            chat_id: GROUP,
            id: 'tgchat_1',
            label: 'Keuken',
            on: true,
            topics: null,
        },
        {
            chat_id: '1001',
            id: 'tgchat_2',
            label: 'Eigenaar',
            on: true,
            topics: null,
        },
    ];
    vi.mocked(readKey).mockResolvedValue({ ok: true, value: 'secret' });
    vi.mocked(connectBot).mockResolvedValue({
        api: pretendApi(),
        bot: BOT.id,
        client: {},
        token: '1:invented-token',
    });
});

describe('the list of commands', () => {
    it('has 33 commands, each once', () => {
        const names = COMMANDS.map(({ name }) => name);
        expect(names).toHaveLength(33);
        expect(new Set(names).size).toBe(33);
    });

    it('fits Telegram, and hides the question in a group', () => {
        for (const { command, description, is_ephemeral } of commandsFor(
            Role.Owner,
        )) {
            expect(command).toMatch(/^[a-z0-9_]{1,32}$/);
            expect(description.length).toBeLessThanOrEqual(256);
            expect(is_ephemeral).toBe(true);
        }
    });

    it('shows staff no command of the owner', () => {
        const staff = commandsFor(Role.Staff).map(({ command }) => command);
        expect(commandsFor(Role.Owner)).toHaveLength(33);
        expect(staff).toHaveLength(
            COMMANDS.filter(({ role }) => role === Role.Staff).length,
        );
        expect(staff).not.toContain('beheer');
    });
});

describe('the address', () => {
    const tunnel = {
        id: 'kitchen',
        localWebhookUrl: 'https://tunnel.example.test',
    };

    it('stands on the shop, or on the address for local tests', () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(webhookAddress(BOT)).toBe(ADDRESS);
        expect(webhookAddress(tunnel)).toBe(
            'https://tunnel.example.test/api/webhooks/telegram/kitchen',
        );
    });

    it.each(['test', 'live'])(
        'ignores the address for local tests in the mode %s',
        (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            expect(webhookAddress(tunnel)).toBe(ADDRESS);
        },
    );
});

describe('setting up a bot', () => {
    it('connects it, with its secret', async () => {
        const report = await setUpBot(scope, BOT, SetupWork.Connection);
        expect(named('setWebhook')).toEqual([
            {
                allowed_updates: [
                    'message',
                    'callback_query',
                    'my_chat_member',
                ],
                secret_token: 'secret',
                url: ADDRESS,
            },
        ]);
        expect(report).toEqual({
            bot: 'kitchen',
            chats: [{ label: 'Keuken', newTopics: 5, state: 'ready' }],
            fault: null,
        });
    });

    it('gives each chat and each owner in a group their list', async () => {
        await setUpBot(scope, BOT, SetupWork.Commands);
        const staff = commandsFor(Role.Staff).length;
        expect(
            named('setMyCommands').map(({ commands, scope: place }) => [
                place,
                (commands as unknown[]).length,
            ]),
        ).toEqual(
            expect.arrayContaining([
                [undefined, staff],
                [{ chat_id: GROUP, type: 'chat' }, staff],
                [{ chat_id: GROUP, type: 'chat_member', user_id: 1001 }, 33],
                [{ chat_id: '1001', type: 'chat' }, 33],
            ]),
        );
        expect(named('setMyCommands')).toHaveLength(4);
        expect(
            named('deleteMyCommands').map(({ scope: place }) => place),
        ).toEqual(
            [1002, 1003].map((user_id) => ({
                chat_id: GROUP,
                type: 'chat_member',
                user_id,
            })),
        );
        expect(named('setChatMenuButton')).toHaveLength(2);
        expect(named('setWebhook')).toEqual([]);
        expect(named('createForumTopic')).toEqual([]);
    });

    it.each([
        ['waits after a fault', ADDRESS, 2, 1_798_442_977, 1],
        ['waits without a fault', ADDRESS, 1, undefined, 0],
        ['had a fault, waits for nothing', ADDRESS, 0, 1_798_442_977, 0],
        ['lost its address', '', 0, undefined, 1],
    ])(
        'is connected anew if it %s',
        async (_, url, waiting, failedAt, times) => {
            vi.mocked(readBots).mockResolvedValue([BOT]);
            answers.getWebhookInfo = {
                last_error_date: failedAt,
                pending_update_count: waiting,
                url,
            };
            expect(await reconnectWaitingBots({})).toEqual({
                reconnected: times,
                silentSince: {},
            });
            expect(named('deleteWebhook')).toHaveLength(times);
            expect(named('setWebhook')).toHaveLength(times);
        },
    );

    it('tells it when a bot that is on has no key', async () => {
        vi.mocked(readBots).mockResolvedValue([BOT]);
        vi.mocked(connectBot).mockResolvedValue(null);
        await expect(reconnectWaitingBots({})).rejects.toThrow();
        expect(calls).toEqual([]);
    });

    it.each([429, 502])(
        'waits half an hour before it tells of an answer %i',
        async (code) => {
            vi.useFakeTimers({ now: new Date('2027-01-10T11:00:00.000Z') });
            vi.mocked(readBots).mockResolvedValue([BOT]);
            refusals.set('getWebhookInfo', { code, text: 'invented' });
            const { silentSince } = await reconnectWaitingBots({});
            expect(silentSince).toEqual({
                kitchen: '2027-01-10T11:00:00.000Z',
            });

            vi.setSystemTime(new Date('2027-01-10T11:29:00.000Z'));
            await expect(reconnectWaitingBots(silentSince)).resolves.toEqual({
                reconnected: 0,
                silentSince,
            });

            vi.setSystemTime(new Date('2027-01-10T11:30:00.000Z'));
            await expect(reconnectWaitingBots(silentSince)).rejects.toThrow();
            vi.useRealTimers();
        },
    );

    it('tells at once of a refused key', async () => {
        vi.mocked(readBots).mockResolvedValue([BOT]);
        refusals.set('getWebhookInfo', { code: 401, text: 'invented' });
        await expect(reconnectWaitingBots({})).rejects.toThrow();
    });

    it('takes the list away from a chat that is off', async () => {
        chats = chats.map((chat) => ({ ...chat, on: false }));
        await setUpBot(scope, BOT, SetupWork.Connection);
        expect(named('setMyCommands')).toHaveLength(1);
        expect(named('deleteMyCommands')).toHaveLength(2);
        expect(named('createForumTopic')).toEqual([]);
    });
});

describe('the topics', () => {
    const report = async () =>
        (await setUpBot(scope, BOT, SetupWork.Connection)).chats[0];

    it('are five, saved with their numbers', async () => {
        await report();
        expect(named('createForumTopic').map(({ name }) => name)).toEqual([
            '🛒 Bestellingen',
            '⚠️ Meldingen',
            '📊 Rapporten',
            '📝 Formulieren',
            '⚙️ Log',
        ]);
        expect(Object.keys(chats[0]?.topics ?? {}).toSorted()).toEqual(
            Object.keys(FIVE),
        );
    });

    it('are not made twice', async () => {
        chats = chats.map((chat) => ({ ...chat, topics: FIVE }));
        refusals.set('editForumTopic', {
            code: 400,
            text: 'Bad Request: TOPIC_NOT_MODIFIED',
        });
        expect(await report()).toMatchObject({ newTopics: 0 });
        expect(chats[0]?.topics).toEqual(FIVE);
    });

    it('are made again after someone deleted them', async () => {
        chats = chats.map((chat) => ({ ...chat, topics: FIVE }));
        refusals.set('editForumTopic', {
            code: 400,
            text: 'Bad Request: message thread not found',
        });
        expect(await report()).toMatchObject({ newTopics: 5 });
        expect(chats[0]?.topics).not.toEqual(FIVE);
    });

    it('are forgotten in a group without topics', async () => {
        chats = chats.map((chat) => ({ ...chat, topics: FIVE }));
        answers.getChat = { id: -1, title: 'a', type: 'group' };
        expect(await report()).toMatchObject({ state: 'no_topics' });
        expect(chats[0]?.topics).toBeNull();
    });

    it('need the right to manage them', async () => {
        answers.getChatMember = {
            can_manage_topics: false,
            status: 'administrator',
        };
        expect(await report()).toMatchObject({ state: 'no_rights' });
    });

    it('name a group that cannot be reached', async () => {
        refusals.set('getChat', {
            code: 400,
            text: 'Bad Request: chat not found',
        });
        expect(await report()).toEqual({
            label: 'Keuken',
            newTopics: 0,
            state: 'unreachable',
        });
    });
});

describe('a bot that fails', () => {
    it.each([
        [401, 'key_refused'],
        [500, 'no_answer'],
        [400, 'refused'],
    ])('is named after %i', async (code, fault) => {
        refusals.set('setWebhook', { code, text: 'invented' });
        expect(await setUpBot(scope, BOT, SetupWork.Connection)).toEqual({
            bot: 'kitchen',
            chats: [],
            fault,
        });
    });

    it('is named without key, secret or https', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        const local = { ...BOT, localWebhookUrl: 'http://example.test' };
        const faultOf = async (bot: typeof BOT) =>
            (await setUpBot(scope, bot, SetupWork.Connection)).fault;
        expect(await faultOf(local)).toBe('no_https');
        vi.mocked(readKey).mockResolvedValue({ ok: false, reason: 'missing' });
        expect(await faultOf(BOT)).toBe('secret_missing');
        vi.mocked(connectBot).mockResolvedValue(null);
        expect(await faultOf(BOT)).toBe('key_missing');
        expect(calls).toEqual([]);
    });

    it('shows in the answer of /webhook, next to the good one', () => {
        const text = toText(
            setupScreen([
                {
                    bot: 'kitchen',
                    chats: [{ label: 'Keuken', newTopics: 5, state: 'ready' }],
                    fault: null,
                },
                { bot: 'office', chats: [], fault: 'key_refused' },
            ]),
        );
        expect(text).toContain('vernieuwd voor 1 van de 2 bots');
        expect(text).toContain('Keuken: forumtopics actief (5 nieuw)');
        expect(text).toContain('office\n⚠️ Niet vernieuwd: Telegram weigert');
        expect(text).toContain('‘Instellingen’, tab Telegram');
    });
});
