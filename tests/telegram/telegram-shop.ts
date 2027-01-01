import { createOrderPaymentCollectionWorkflow } from '@medusajs/medusa/core-flows';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { readKey } from '@minomarkt/medusa/src/modules/system/settings/read';
import { TELEGRAM_MODULE } from '@minomarkt/medusa/src/modules/telegram/index';
import type { TelegramService } from '@minomarkt/medusa/src/modules/telegram/service';
import { startSaving } from '@minomarkt/medusa/src/workflows/settings/change-settings';
import { toEuros } from '@minomarkt/money';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import {
    BotKey,
    botKeyName,
    ChatService,
} from '@minomarkt/shared/settings/telegram';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import {
    AlertGroup,
    AlertKind,
    ChatEvent,
} from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { vi } from 'vitest';

import {
    FORUM_CHAT,
    PEOPLE,
    type PretendMessage,
    type PretendTelegram,
    startTelegram,
} from '../fakes/telegram/server.ts';
import {
    inventDish,
    inventOrder,
    inventStaff,
    SOUP_CENTS,
} from '../integration/money/invented-order.ts';
import type { Settings } from '../integration/run-command.ts';
import { type StartedShop, startShop } from '../integration/start.ts';

const BOT = 'proefbot';
const BOT_NUMBER = '7000000001';
const TOKEN = `${BOT_NUMBER}:invented-token-of-the-pretend-telegram`;
const WEBHOOK_PATH = `/webhooks/telegram/${BOT}`;
const WARNING_OF_NO_MAIL = 'Bericht niet verstuurd';
const WITHIN = { interval: 250, timeout: 30_000 };

export const READY_CHAT = '-1000000000002';
export const [OWNER, STAFF] = PEOPLE;

type Actor = Awaited<ReturnType<typeof inventStaff>>;

export interface InventedOrder {
    readonly id: string;
    readonly number: string;
}

export interface TelegramShop {
    readonly cardsIn: (chat: string, number: string) => PretendMessage[];
    readonly order: (start?: string, end?: string) => Promise<InventedOrder>;
    readonly owner: Actor;
    readonly press: (
        userId: number,
        message: PretendMessage,
        start: string,
    ) => Promise<void>;
    readonly say: (
        userId: number,
        text: string,
        chat?: string,
    ) => Promise<PretendMessage>;
    readonly secret: string;
    readonly shop: StartedShop;
    readonly staff: Actor;
    readonly stop: () => Promise<void>;
    readonly telegram: PretendTelegram;
    readonly webhookPath: string;
}

export function soon<Found>(check: () => Found | Promise<Found>) {
    return vi.waitFor(check, WITHIN);
}

export function toPerson({ name, role, staffId }: Actor): StaffPerson {
    return {
        email: `${role}@example.test`,
        id: staffId,
        name,
        role,
        secondStepDone: true,
        telegramNumbers: [],
        userId: `user_${role}`,
    };
}

async function addChats({ scope }: StartedShop): Promise<void> {
    const chat = {
        alerts: Object.values(AlertGroup),
        bot: BOT,
        forms: [],
        on: true,
        silent: false,
    };
    await scope.resolve<TelegramService>(TELEGRAM_MODULE).createTelegramChats([
        {
            ...chat,
            chat_id: FORUM_CHAT,
            events: [ChatEvent.Received],
            label: 'Keuken',
        },
        {
            ...chat,
            chat_id: READY_CHAT,
            events: [ChatEvent.Ready],
            label: 'Balie',
        },
        ...[OWNER, STAFF].map(({ id, name }) => ({
            ...chat,
            chat_id: String(id),
            events: [],
            label: `Privé ${name}`,
        })),
    ]);
}

async function linkAccounts(
    { scope }: StartedShop,
    owner: Actor,
    staff: Actor,
): Promise<void> {
    await scope.resolve<StaffService>(STAFF_MODULE).createStaffAccounts([
        {
            staff_member_id: owner.staffId,
            telegram_user_id: String(OWNER.id),
        },
        {
            staff_member_id: staff.staffId,
            telegram_user_id: String(STAFF.id),
        },
    ]);
}

async function saveBot(shop: StartedShop, owner: Actor): Promise<string> {
    const { isFollowedUp } = await startSaving(
        shop.scope,
        toPerson(owner),
        SettingGroup.Telegram,
        {
            content: {
                bots: [
                    {
                        enabled: true,
                        id: BOT,
                        localWebhookUrl: 'https://shop.example.test',
                        type: ChatService.Telegram,
                    },
                ],
            },
            keys: { [botKeyName(BOT, BotKey.Token)]: TOKEN },
            version: null,
        },
    );
    const secret = await readKey(
        SettingGroup.Telegram,
        botKeyName(BOT, BotKey.WebhookSecret),
    );
    if (!isFollowedUp || !secret.ok) {
        throw new Error('The pretend bot was not set up');
    }
    return secret.value;
}

async function silenceFailedMails(
    { scope }: StartedShop,
    owner: Actor,
): Promise<void> {
    await startSaving(scope, toPerson(owner), SettingGroup.Messages, {
        content: { chatAlerts: { [AlertKind.MessageFailed]: false } },
        keys: {},
        version: null,
    });
}

async function readNumber({ scope }: StartedShop, id: string): Promise<string> {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: id },
            { select: ['visible_number'], take: 1 },
        );
    return String(record?.visible_number);
}

function isAnswerTo(
    { chatId, from, onlyFor, text }: PretendMessage,
    userId: number,
): boolean {
    return (
        from === null &&
        (chatId === String(userId) || onlyFor === userId) &&
        !text.includes(WARNING_OF_NO_MAIL)
    );
}

async function requireAllHandled({ scope }: StartedShop): Promise<void> {
    const open = await scope
        .resolve<TelegramService>(TELEGRAM_MODULE)
        .listTelegramUpdates({ attempts: 0, handled_at: null }, { take: 1 });
    if (open.length > 0) {
        throw new Error('A message to the bot is still being handled');
    }
}

export async function startTelegramShop(
    settings: Settings = {},
): Promise<TelegramShop> {
    const pretend = startTelegram({ port: 0 });
    const { telegram } = pretend;
    let shop: StartedShop;
    try {
        shop = await startShop({
            settings: { ...settings, TELEGRAM_API_ROOT: pretend.address },
        });
    } catch (error) {
        await pretend.stop();
        throw error;
    }
    const stop = async () => {
        await shop.stop();
        await pretend.stop();
    };
    try {
        const dish = await inventDish(shop.scope);
        const owner = await inventStaff(shop.scope, Role.Owner);
        const staff = await inventStaff(shop.scope, Role.Staff);
        await linkAccounts(shop, owner, staff);
        await addChats(shop);
        await silenceFailedMails(shop, owner);
        const secret = await saveBot(shop, owner);
        await shop.worker.stop();
        await shop.worker.start();
        const connect = async () => {
            await telegram.call(BOT_NUMBER, 'setWebhook', {
                secret_token: secret,
                url: `${shop.server.address}${WEBHOOK_PATH}`,
            });
        };
        await connect();
        const day = addDays(dayOf(new Date()), 2);
        return {
            cardsIn: (chat, number) =>
                [...telegram.messages.values()].filter(
                    ({ chatId, from, onlyFor, text }) =>
                        chatId === chat &&
                        from === null &&
                        onlyFor === null &&
                        text.includes(`Bestelling #${number} · `),
                ),
            order: async (start = '18:00', end = '18:15') => {
                const id = await inventOrder(shop.scope, dish, {
                    day,
                    end,
                    start,
                });
                await createOrderPaymentCollectionWorkflow(shop.scope).run({
                    input: {
                        amount: Number(toEuros(SOUP_CENTS)),
                        order_id: id,
                    },
                });
                return { id, number: await readNumber(shop, id) };
            },
            owner,
            press: async (userId, { buttons, id, text }, start) => {
                const data = buttons
                    .flat()
                    .find((button) =>
                        button.callback_data?.startsWith(start),
                    )?.callback_data;
                if (data === undefined) {
                    throw new Error(
                        `The message has no button ${start}: ${text}`,
                    );
                }
                await connect();
                await telegram.act({
                    action: 'tap',
                    data,
                    messageId: id,
                    userId,
                });
            },
            say: async (userId, text, chat = String(userId)) => {
                const known = new Set(telegram.messages.keys());
                await connect();
                await telegram.act({
                    action: 'type',
                    chatId: chat,
                    text,
                    userId,
                });
                return soon(async () => {
                    await requireAllHandled(shop);
                    const answer = [...telegram.messages.values()].findLast(
                        (message) =>
                            !known.has(message.id) &&
                            isAnswerTo(message, userId),
                    );
                    if (answer === undefined) {
                        throw new Error(`No answer yet to ${text}`);
                    }
                    return answer;
                });
            },
            secret,
            shop,
            staff,
            stop,
            telegram,
            webhookPath: WEBHOOK_PATH,
        };
    } catch (error) {
        await stop();
        throw error;
    }
}
