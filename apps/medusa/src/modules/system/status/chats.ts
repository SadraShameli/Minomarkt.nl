import type { MedusaContainer } from '@medusajs/framework/types';
import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { readSettings } from '~/modules/system/settings/read';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { TelegramService } from '~/modules/telegram/service';
import { connectBot } from '~/telegram/connection';
import { webhookAddress } from '~/telegram/setup';

import { inTime } from './part';

export const BotConnection = {
    Connected: 'connected',
    Disconnected: 'disconnected',
    NoKey: 'no_key',
    Off: 'off',
    Unknown: 'unknown',
} as const;

export type BotConnection = (typeof BotConnection)[keyof typeof BotConnection];

interface Webhook {
    readonly connection: BotConnection;
    readonly lastError: string | null;
    readonly lastErrorAt: string | null;
    readonly name: string | null;
    readonly waiting: number | null;
}

export interface BotStatus extends Webhook {
    readonly id: string;
    readonly lastUpdateAt: string | null;
}

export interface ChatStatus {
    readonly bot: string;
    readonly fault: string | null;
    readonly id: string;
    readonly label: string;
    readonly lastSentAt: string | null;
    readonly on: boolean;
}

export interface TelegramStatus {
    readonly bots: readonly BotStatus[];
    readonly chats: readonly ChatStatus[];
}

function without(connection: BotConnection): Webhook {
    return {
        connection,
        lastError: null,
        lastErrorAt: null,
        name: null,
        waiting: null,
    };
}

async function askWebhook(
    bot: Parameters<typeof webhookAddress>[0],
): Promise<Webhook> {
    const connection = await connectBot(bot.id);
    if (connection === null) {
        return without(BotConnection.NoKey);
    }
    const [info, me] = await Promise.all([
        connection.api.getWebhookInfo(),
        connection.api.getMe(),
    ]);
    const { last_error_date: failedAt, last_error_message: lastError } = info;
    return {
        connection:
            info.url === webhookAddress(bot)
                ? BotConnection.Connected
                : BotConnection.Disconnected,
        lastError: lastError ?? null,
        lastErrorAt:
            failedAt === undefined
                ? null
                : new Date(failedAt * 1000).toISOString(),
        name: me.username ?? null,
        waiting: info.pending_update_count,
    };
}

export async function readTelegramStatus(
    scope: MedusaContainer,
): Promise<TelegramStatus> {
    const telegram = scope.resolve<TelegramService>(TELEGRAM_MODULE);
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const [{ bots }, chats] = await Promise.all([
        readSettings(SettingGroup.Telegram, { fresh: true }),
        telegram.listTelegramChats({}, { take: null }),
    ]);
    const botStatus = bots.map(async (bot): Promise<BotStatus> => {
        const [webhook, [update]] = await Promise.all([
            bot.enabled
                ? inTime(askWebhook(bot), without(BotConnection.Unknown))
                : without(BotConnection.Off),
            telegram.listTelegramUpdates(
                { bot: bot.id },
                { order: { received_at: 'DESC' }, take: 1 },
            ),
        ]);
        return {
            ...webhook,
            id: bot.id,
            lastUpdateAt: update
                ? new Date(update.received_at).toISOString()
                : null,
        };
    });
    const inOrder = chats.toSorted((one, other) =>
        one.label.localeCompare(other.label, 'nl'),
    );
    const chatStatus = inOrder.map(async (chat): Promise<ChatStatus> => {
        const [sent] = await system.listMessages(
            {
                channel: MessageChannel.Telegram,
                place: chat.id,
                state: MessageState.Sent,
            },
            { order: { sent_at: 'DESC' }, select: ['sent_at'], take: 1 },
        );
        return {
            bot: chat.bot,
            fault: chat.last_fault,
            id: chat.id,
            label: chat.label,
            lastSentAt: sent?.sent_at
                ? new Date(sent.sent_at).toISOString()
                : null,
            on: chat.on,
        };
    });
    return {
        bots: await Promise.all(botStatus),
        chats: await Promise.all(chatStatus),
    };
}
