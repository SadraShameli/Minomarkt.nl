import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { LIVE_QUERY } from '~/admin/lib/fresh';
import { askShop } from '../access/ask-shop.ts';

export const STATUS = '/admin/shop/status';
export const STATUS_KEY = ['shop', 'status'] as const;

export const LOOK_EVERY_MS = 30_000;

const moment = z.string().nullable();
const text = z.string().nullable();

function part<Content extends z.ZodType>(content: Content) {
    return z.discriminatedUnion('isRead', [
        z.object({ content, isRead: z.literal(true) }),
        z.object({ isRead: z.literal(false) }),
    ]);
}

const ShopMessage = z.object({
    canTryAgain: z.boolean(),
    channel: z.enum(MessageChannel),
    error: text,
    id: z.string(),
    label: z.string(),
    queuedAt: z.string(),
    subject: z.object({ id: z.string(), type: z.string() }),
});

export type ShopMessage = z.infer<typeof ShopMessage>;

const Job = z.object({
    error: text,
    health: z.enum(['failed', 'good', 'late', 'never', 'stopped']),
    lastGoodAt: moment,
    name: z.string(),
    result: z.record(z.string(), z.unknown()).nullable(),
    seconds: z.number().nullable(),
    times: z.string(),
});

export type Job = z.infer<typeof Job>;

const Bot = z.object({
    connection: z.enum([
        'connected',
        'disconnected',
        'no_key',
        'off',
        'unknown',
    ]),
    id: z.string(),
    lastError: text,
    lastErrorAt: moment,
    lastUpdateAt: moment,
    name: text,
    waiting: z.number().nullable(),
});

const Chat = z.object({
    fault: text,
    id: z.string(),
    label: z.string(),
    lastSentAt: moment,
    on: z.boolean(),
});

const Telegram = z.object({ bots: z.array(Bot), chats: z.array(Chat) });

export type Telegram = z.infer<typeof Telegram>;

const Printer = z.object({
    id: z.string(),
    isOnline: z.boolean(),
    lastSeenAt: moment,
    message: text,
    name: z.string(),
    paper: z.string(),
    uncertain: z.number(),
    waiting: z.number(),
});

export type Printer = z.infer<typeof Printer>;

const ServiceStatus = z.object({
    answer: z.enum(['good', 'refused', 'unknown', 'not_asked']).nullable(),
    isOn: z.boolean(),
    isTest: z.boolean(),
    key: z.enum(['set', 'missing', 'unreadable']),
    lastError: text,
    lastGoodAt: moment,
    service: z.enum([
        'algolia',
        'bird',
        'brevo',
        'google',
        'lettermint',
        'mollie',
        'postcode',
        'sentry',
    ]),
    waiting: z.number(),
});

export type ServiceStatus = z.infer<typeof ServiceStatus>;

const Connections = z.object({
    google: z.object({
        permissions: z.record(
            z.string(),
            z.enum(['ended', 'missing', 'never', 'works']),
        ),
    }),
    services: z.array(ServiceStatus),
});

export type Connections = z.infer<typeof Connections>;

const Copy = z.object({ good: z.boolean(), lastGoodAt: moment });

const Backup = z.object({
    changes: Copy,
    copies: z
        .object({ copy: Copy, photos: Copy, restoreTest: Copy })
        .nullable(),
});

export type Backup = z.infer<typeof Backup>;

const Attention = z.object({
    concern: z.enum([
        'backup_late',
        'bot_disconnected',
        'company_name_missing',
        'google_permission',
        'job_failed',
        'job_late',
        'jobs_stopped',
        'key_missing',
        'key_refused',
        'key_unreadable',
        'messages_failed',
        'printer_silent',
        'prints_uncertain',
        'vat_missing',
    ]),
    subject: text,
});

export type Attention = z.infer<typeof Attention>;

const Messages = z.object({
    alerts: z.array(ShopMessage),
    counts: z.array(
        z.object({
            channel: z.enum(MessageChannel),
            number: z.number(),
            state: z.enum(MessageState),
        }),
    ),
});

export type Messages = z.infer<typeof Messages>;

const ShopStatus = z.object({
    failed: z.array(ShopMessage),
    status: z
        .object({
            attention: z.array(Attention),
            backup: part(Backup.nullable()),
            connections: part(Connections),
            jobs: part(z.array(Job)),
            messages: part(Messages),
            printers: part(z.array(Printer)),
            readAt: z.string(),
            telegram: part(Telegram),
        })
        .nullable(),
});

export type ShopStatus = z.infer<typeof ShopStatus>;

async function readStatus(): Promise<ShopStatus> {
    const asked = await askShop(STATUS, { isOwnRefresh: true });
    if (!asked.isDone) {
        throw new Error('The status could not be read');
    }
    return ShopStatus.parse(asked.answer);
}

export function useShopStatus() {
    return useQuery({
        queryFn: readStatus,
        queryKey: STATUS_KEY,
        refetchInterval: LOOK_EVERY_MS,
        ...LIVE_QUERY,
    });
}
