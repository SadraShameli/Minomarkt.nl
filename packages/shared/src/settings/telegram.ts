import * as z from 'zod';

import { HttpsAddress, isWithoutDoubles, KeyText, orEmpty } from './fields.ts';

export const ChatService = {
    Telegram: 'telegram',
} as const;

export type ChatService = (typeof ChatService)[keyof typeof ChatService];

export const BotKey = {
    Token: 'token',
    WebhookSecret: 'webhookSecret',
} as const;

export type BotKey = (typeof BotKey)[keyof typeof BotKey];

const BotId = z.string().regex(/^[a-z0-9-]{1,50}$/);

export const TelegramSettings = z.object({
    bots: z
        .array(
            z.object({
                id: BotId,
                type: z.enum(ChatService).default(ChatService.Telegram),
                enabled: z.boolean().default(true),
                localWebhookUrl: orEmpty(HttpsAddress),
            }),
        )
        .refine((bots) => isWithoutDoubles(bots.map(({ id }) => id)))
        .default([]),
});

export type TelegramSettings = z.infer<typeof TelegramSettings>;

interface KnownBot {
    readonly enabled: boolean;
    readonly type: string;
}

export function botsOn<Bot extends KnownBot>({
    bots,
}: {
    readonly bots: readonly Bot[];
}): Bot[] {
    return bots.filter(
        ({ enabled, type }) => enabled && type === ChatService.Telegram,
    );
}

export const TelegramKeys = z.record(
    z.templateLiteral([BotId, ':', z.enum(BotKey)]),
    KeyText,
);

export function botKeyName(botId: string, key: BotKey) {
    return `${botId}:${key}` as const;
}
