import type { MedusaContainer } from '@medusajs/framework/types';
import { Sign } from '@minomarkt/emails/chat/texts';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import {
    BotKey,
    botKeyName,
    type TelegramSettings,
} from '@minomarkt/shared/settings/telegram';
import { ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { subMinutes } from 'date-fns';
import { type Api, GrammyError, HttpError } from 'grammy';
import type { BotCommand, BotCommandScope } from 'grammy/types';

import { readEnvironment } from '~/environment';
import { allInOrder, doEachTogether, mapTogether } from '~/lib/do-each';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { readSendFault, SendFaultName } from '~/lib/sending';
import { hasRole } from '~/modules/staff/access/require-staff';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import { readKey } from '~/modules/system/settings/read';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';
import { topicsOf } from '~/modules/telegram/topics';

import { COMMANDS } from './command-list';
import { connectBot, readBots } from './connection';
import { isRefused } from './faults';

const GROUP_CHAT_PREFIX = '-';
const MINUTES_OF_SILENCE_BEFORE_REPORT = 30;
const WEBHOOK_PATH = '/api/webhooks/telegram/';
const UPDATES = ['message', 'callback_query', 'my_chat_member'] as const;
const TOPIC_IS_GONE = /thread not found|topic_id_invalid|topic_deleted/i;

const HttpStatus = {
    Unauthorized: 401,
    NotFound: 404,
    TooManyRequests: 429,
    ServerError: 500,
} as const;

const TOPIC_NAMES = {
    [ChatTopic.Orders]: `${Sign.Cart} Bestellingen`,
    [ChatTopic.Alerts]: `${Sign.Warning} Meldingen`,
    [ChatTopic.Reports]: `${Sign.Stats} Rapporten`,
    [ChatTopic.Forms]: `${Sign.Form} Formulieren`,
    [ChatTopic.Log]: `${Sign.Settings} Log`,
} as const satisfies Readonly<Record<ChatTopic, string>>;

export const SetupWork = {
    Commands: 'commands',
    Connection: 'connection',
} as const;

export type SetupWork = (typeof SetupWork)[keyof typeof SetupWork];

export const SetupFault = {
    HeldBack: 'held_back',
    KeyMissing: 'key_missing',
    KeyRefused: 'key_refused',
    NoAnswer: 'no_answer',
    NoHttps: 'no_https',
    Refused: 'refused',
    SecretMissing: 'secret_missing',
} as const;

export type SetupFault = (typeof SetupFault)[keyof typeof SetupFault];

export const ChatState = {
    NoRights: 'no_rights',
    NoTopics: 'no_topics',
    Ready: 'ready',
    Unreachable: 'unreachable',
} as const;

export type ChatState = (typeof ChatState)[keyof typeof ChatState];

export interface ChatReport {
    readonly label: string;
    readonly newTopics: number;
    readonly state: ChatState;
}

export interface BotReport {
    readonly bot: string;
    readonly chats: readonly ChatReport[];
    readonly fault: SetupFault | null;
}

type BotSettings = TelegramSettings['bots'][number];

interface Chat {
    readonly chat_id: string;
    readonly id: string;
    readonly label: string;
    readonly on: boolean;
}

interface People {
    readonly others: readonly string[];
    readonly owners: readonly string[];
}

function telegramOf(scope: MedusaContainer): TelegramService {
    return scope.resolve<TelegramService>(TELEGRAM_MODULE);
}

function isGroup({ chat_id }: Chat): boolean {
    return chat_id.startsWith(GROUP_CHAT_PREFIX);
}

async function worksForChat(work: () => Promise<unknown>): Promise<boolean> {
    try {
        await work();
        return true;
    } catch (error) {
        if (isRefused(error)) {
            return false;
        }
        throw error;
    }
}

export function commandsFor(role: Role): BotCommand[] {
    return COMMANDS.filter((command) => hasRole({ role }, command.role)).map(
        ({ description, name }) => ({
            command: name,
            description,
            is_ephemeral: true,
        }),
    );
}

export function webhookAddress({
    id,
    localWebhookUrl,
}: Pick<BotSettings, 'id' | 'localWebhookUrl'>): string {
    const ownAddress = readMode() === ShopMode.Local ? localWebhookUrl : '';
    const start = ownAddress || readEnvironment().SITE_ADDRESS;
    return `${start.replace(/\/+$/, '')}${WEBHOOK_PATH}${id}`;
}

async function readPeople(scope: MedusaContainer): Promise<People> {
    const members = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({}, { relations: ['accounts'], take: null });
    const numbersOf = (isWanted: boolean) =>
        members
            .filter(
                ({ on, removed_at, role }) =>
                    (on && removed_at === null && role === Role.Owner) ===
                    isWanted,
            )
            .flatMap(({ accounts }) =>
                accounts.map(({ telegram_user_id }) => telegram_user_id),
            );
    return { others: numbersOf(false), owners: numbersOf(true) };
}

async function giveCommands(
    api: Api,
    chat: Chat,
    { others, owners }: People,
): Promise<boolean> {
    const { chat_id } = chat;
    const ofChat: BotCommandScope = { chat_id, type: 'chat' };
    if (!chat.on) {
        await worksForChat(() => api.deleteMyCommands({ scope: ofChat }));
        return true;
    }
    const role =
        !isGroup(chat) && owners.includes(chat_id) ? Role.Owner : Role.Staff;
    const isReached = await worksForChat(() =>
        api.setMyCommands(commandsFor(role), { scope: ofChat }),
    );
    if (!isReached) {
        return false;
    }
    if (!isGroup(chat)) {
        return worksForChat(() =>
            api.setChatMenuButton({
                chat_id: Number(chat_id),
                menu_button: { type: 'commands' },
            }),
        );
    }
    const ofMember = (userId: string): BotCommandScope => ({
        chat_id,
        type: 'chat_member',
        user_id: Number(userId),
    });
    await Promise.all([
        ...owners.map((owner) =>
            worksForChat(() =>
                api.setMyCommands(commandsFor(Role.Owner), {
                    scope: ofMember(owner),
                }),
            ),
        ),
        ...others.map((other) =>
            worksForChat(() =>
                api.deleteMyCommands({ scope: ofMember(other) }),
            ),
        ),
    ]);
    return true;
}

async function isTopicGone(
    api: Api,
    chat: string,
    topic: number,
): Promise<boolean> {
    try {
        await api.editForumTopic(chat, topic);
        return false;
    } catch (error) {
        if (isRefused(error)) {
            return TOPIC_IS_GONE.test(error.description);
        }
        throw error;
    }
}

function makeTopic(
    scope: MedusaContainer,
    api: Api,
    chat: Chat,
    topic: ChatTopic,
): Promise<boolean> {
    return underSmallLock(
        scope,
        SmallLock.telegram(chat.id, `topic-${topic}`),
        async () => {
            const telegram = telegramOf(scope);
            const { topics } = await telegram.retrieveTelegramChat(chat.id);
            const stored = topicsOf(topics)[topic];
            if (
                stored !== undefined &&
                !(await isTopicGone(api, chat.chat_id, stored))
            ) {
                return false;
            }
            const { message_thread_id } = await api.createForumTopic(
                chat.chat_id,
                TOPIC_NAMES[topic],
            );
            const latest = await telegram.retrieveTelegramChat(chat.id);
            await telegram.updateTelegramChats({
                id: chat.id,
                topics: {
                    ...topicsOf(latest.topics),
                    [topic]: message_thread_id,
                },
            });
            return true;
        },
    );
}

async function mayMakeTopics(
    api: Api,
    chat: string,
    botNumber: number,
): Promise<boolean> {
    const member = await api.getChatMember(chat, botNumber);
    return (
        member.status === 'creator' ||
        (member.status === 'administrator' && member.can_manage_topics === true)
    );
}

async function makeTopics(
    scope: MedusaContainer,
    api: Api,
    chat: Chat,
    botNumber: number,
): Promise<Omit<ChatReport, 'label'>> {
    try {
        const found = await api.getChat(chat.chat_id);
        if (found.type !== 'supergroup' || found.is_forum !== true) {
            await telegramOf(scope).updateTelegramChats({
                id: chat.id,
                topics: null,
            });
            return { newTopics: 0, state: ChatState.NoTopics };
        }
        if (!(await mayMakeTopics(api, chat.chat_id, botNumber))) {
            return { newTopics: 0, state: ChatState.NoRights };
        }
        let newTopics = 0;
        for (const topic of Object.values(ChatTopic)) {
            newTopics += (await makeTopic(scope, api, chat, topic)) ? 1 : 0;
        }
        return { newTopics, state: ChatState.Ready };
    } catch (error) {
        if (isRefused(error)) {
            return { newTopics: 0, state: ChatState.Unreachable };
        }
        throw error;
    }
}

async function setUpChats(
    scope: MedusaContainer,
    api: Api,
    bot: string,
    work: SetupWork,
): Promise<ChatReport[]> {
    const [chats, people] = await Promise.all([
        telegramOf(scope).listTelegramChats({ bot }, { take: null }),
        readPeople(scope),
    ]);
    const [{ id: botNumber }] = await allInOrder([
        api.getMe(),
        api.setMyCommands(commandsFor(Role.Staff)),
        api.setChatMenuButton({ menu_button: { type: 'commands' } }),
    ]);
    const reports = await mapTogether(
        chats,
        async (chat): Promise<ChatReport[]> => {
            const { label } = chat;
            if (!(await giveCommands(api, chat, people))) {
                return [{ label, newTopics: 0, state: ChatState.Unreachable }];
            }
            return chat.on && isGroup(chat) && work === SetupWork.Connection
                ? [
                      {
                          label,
                          ...(await makeTopics(scope, api, chat, botNumber)),
                      },
                  ]
                : [];
        },
    );
    return reports.flat();
}

async function connect(api: Api, bot: BotSettings): Promise<SetupFault | null> {
    const address = webhookAddress(bot);
    const isPretend = readEnvironment().TELEGRAM_API_ROOT !== undefined;
    if (!address.startsWith('https://') && !isPretend) {
        return SetupFault.NoHttps;
    }
    const secret = await readKey(
        SettingGroup.Telegram,
        botKeyName(bot.id, BotKey.WebhookSecret),
    );
    if (!secret.ok) {
        return SetupFault.SecretMissing;
    }
    await api.deleteWebhook();
    await api.setWebhook(address, {
        allowed_updates: UPDATES,
        secret_token: secret.value,
    });
    const { url } = await api.getWebhookInfo();
    return url === address ? null : SetupFault.Refused;
}

function faultOf(error: unknown): SetupFault | null {
    if (error instanceof HttpError) {
        return SetupFault.NoAnswer;
    }
    if (error instanceof GrammyError) {
        const { error_code: status } = error;
        if (
            status === HttpStatus.Unauthorized ||
            status === HttpStatus.NotFound
        ) {
            return SetupFault.KeyRefused;
        }
        return status === HttpStatus.TooManyRequests ||
            status >= HttpStatus.ServerError
            ? SetupFault.NoAnswer
            : SetupFault.Refused;
    }
    return readSendFault(error)?.name === SendFaultName.HeldBack
        ? SetupFault.HeldBack
        : null;
}

async function reconnectWaiting(bot: BotSettings): Promise<boolean> {
    const connection = await connectBot(bot.id);
    if (connection === null) {
        throw new Error(
            `Bot ${bot.id} is not connected: ${SetupFault.KeyMissing}.`,
        );
    }
    const {
        last_error_date: failedAt,
        pending_update_count: waiting,
        url,
    } = await connection.api.getWebhookInfo();
    const isWaiting = failedAt !== undefined && waiting > 0;
    if (url === webhookAddress(bot) && !isWaiting) {
        return false;
    }
    const fault = await connect(connection.api, bot);
    if (fault !== null) {
        throw new Error(`Bot ${bot.id} is not connected: ${fault}.`);
    }
    return true;
}

export type SilentSince = Readonly<Record<string, string>>;

export async function reconnectWaitingBots(
    silentBefore: SilentSince,
): Promise<{ reconnected: number; silentSince: SilentSince }> {
    const now = new Date();
    const silentSince: Record<string, string> = {};
    let reconnected = 0;
    await doEachTogether(await readBots(), async (bot) => {
        try {
            const isReconnected = await reconnectWaiting(bot);
            reconnected += isReconnected ? 1 : 0;
        } catch (error) {
            const fault = faultOf(error);
            if (fault === SetupFault.HeldBack) {
                return;
            }
            const since = silentBefore[bot.id] ?? now.toISOString();
            const isShort =
                new Date(since) >
                subMinutes(now, MINUTES_OF_SILENCE_BEFORE_REPORT);
            if (fault !== SetupFault.NoAnswer || !isShort) {
                throw error;
            }
            silentSince[bot.id] = since;
        }
    });
    return { reconnected, silentSince };
}

export interface SetupPlan {
    readonly address: string;
    readonly bot: string;
    readonly chats: readonly string[];
}

export async function readSetupPlan(
    scope: MedusaContainer,
): Promise<SetupPlan[]> {
    const [bots, chats] = await Promise.all([
        readBots(),
        telegramOf(scope).listTelegramChats(
            { on: true },
            { order: { label: 'ASC' }, take: null },
        ),
    ]);
    return bots.map((bot) => ({
        address: webhookAddress(bot),
        bot: bot.id,
        chats: chats
            .filter((chat) => chat.bot === bot.id)
            .map(({ label }) => label),
    }));
}

export async function setUpBot(
    scope: MedusaContainer,
    bot: BotSettings,
    work: SetupWork,
): Promise<BotReport> {
    const { id } = bot;
    const connection = await connectBot(id);
    if (connection === null) {
        return { bot: id, chats: [], fault: SetupFault.KeyMissing };
    }
    const { api } = connection;
    try {
        const fault =
            work === SetupWork.Connection ? await connect(api, bot) : null;
        return {
            bot: id,
            chats: fault === null ? await setUpChats(scope, api, id, work) : [],
            fault,
        };
    } catch (error) {
        const fault = faultOf(error);
        if (fault === null) {
            throw error;
        }
        return { bot: id, chats: [], fault };
    }
}
