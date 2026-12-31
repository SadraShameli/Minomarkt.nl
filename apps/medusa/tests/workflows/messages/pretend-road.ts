import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import { SYSTEM_MODULE } from '~/modules/system/index';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';
import type { MessageRow } from '~/workflows/messages/message-row';

const LEASE_MS = 5 * 60_000;

export interface PretendNotification {
    created_at: Date;
    external_id: string | null;
    id: string;
    idempotency_key: string;
    status: string;
}

export interface SentToProvider {
    readonly channel: string;
    readonly content: Readonly<Record<string, unknown>>;
    readonly from?: string;
    readonly idempotency_key: string;
    readonly provider_data: Readonly<Record<string, unknown>>;
    readonly template: string;
    readonly to: string;
}

export function makeRow(values: Partial<MessageRow>): MessageRow {
    const now = new Date();
    return {
        about: [],
        attempts: 0,
        channel: 'email',
        created_at: now,
        deleted_at: null,
        due_at: now,
        id: 'msg_1',
        key: 'order:order_1:order_ready',
        kind: 'order_ready',
        last_error: null,
        lease_until: null,
        person: null,
        place: null,
        receiver: 'anna@example.test',
        result: null,
        sent_at: null,
        service_number: null,
        state: 'open',
        subject: 'order:order_1',
        updated_at: now,
        values: null,
        ...values,
    };
}

export function makeRoad() {
    const rows: MessageRow[] = [];
    const notifications: PretendNotification[] = [];
    const blocked = new Set<string>();
    const bookings: { ends_at: Date; starts_at: Date }[] = [];
    const order: {
        picked_up_at: Date | null;
        state: string;
        visible_number: number;
    } = { picked_up_at: null, state: 'ready', visible_number: 1042 };
    const refusals: { email_key: string; kind: string }[] = [];
    const stockAlert: { stopped_at: Date | null } = { stopped_at: null };
    const provider = vi.fn<(sent: SentToProvider) => Promise<string | null>>(
        async () => 'service-1',
    );
    const logger = { error: vi.fn(), warn: vi.fn() };

    const system = {
        listMessages: async (wanted: {
            id?: string | { $ne: string };
            key?: string;
        }) =>
            rows
                .filter(
                    ({ id, key }) =>
                        (typeof wanted.id === 'object'
                            ? id !== wanted.id.$ne
                            : wanted.id === undefined || id === wanted.id) &&
                        (wanted.key === undefined || key === wanted.key),
                )
                .map((row) => ({ ...row })),
        reopenMessage: async (id: string, values: string) => {
            const row = rows.find((one) => one.id === id);
            if (row?.state !== 'failed') {
                return false;
            }
            Object.assign(row, {
                attempts: 0,
                due_at: new Date(),
                state: 'open',
                values,
            });
            return true;
        },
        takeMessage: async (id: string) => {
            const now = new Date();
            const row = rows.find((one) => one.id === id);
            const isFree =
                row !== undefined &&
                ((row.state === 'open' && row.due_at <= now) ||
                    (row.state === 'sending' &&
                        row.lease_until !== null &&
                        row.lease_until < now));
            if (isFree) {
                row.attempts += 1;
                row.state = 'sending';
                row.lease_until = new Date(now.getTime() + LEASE_MS);
            }
            return isFree;
        },
        updateMessages: vi.fn(
            async ({ id, ...values }: Partial<MessageRow>) => {
                Object.assign(rows.find((row) => row.id === id) ?? {}, values);
            },
        ),
    };

    const notification = {
        createNotifications: async (sent: SentToProvider) => {
            const { idempotency_key } = sent;
            let stored = notifications.find(
                (one) => one.idempotency_key === idempotency_key,
            );
            if (stored && stored.status !== 'failure') {
                return [];
            }
            if (!stored) {
                stored = {
                    created_at: new Date(),
                    external_id: null,
                    id: `noti_${notifications.length + 1}`,
                    idempotency_key,
                    status: 'pending',
                };
                notifications.push(stored);
            }
            try {
                stored.external_id = await provider(sent);
                stored.status = 'success';
            } catch (error) {
                stored.status = 'failure';
                throw new Error(
                    `Failed to send notification with id ${stored.id}:\n${
                        error instanceof Error ? error.message : ''
                    }`,
                    { cause: error },
                );
            }
            return [];
        },
        listNotifications: async (wanted: { idempotency_key: string }) =>
            notifications.filter(
                (one) => one.idempotency_key === wanted.idempotency_key,
            ),
        updateNotifications: async (values: Partial<PretendNotification>) => {
            Object.assign(
                notifications.find(({ id }) => id === values.id) ?? {},
                values,
            );
        },
    };

    const parts: Readonly<Record<string, unknown>> = {
        [ContainerRegistrationKeys.LOGGER]: logger,
        [Modules.NOTIFICATION]: notification,
        [ORDERS_MODULE]: { listOrderRecords: async () => [order] },
        [PEOPLE_MODULE]: {
            listBlockedAddresses: async (wanted: { email_key: string }) =>
                blocked.has(wanted.email_key) ? [{ id: 'blocked_1' }] : [],
            listMessageRefusals: async (wanted: {
                email_key: string;
                kind: string;
            }) =>
                refusals.filter(
                    ({ email_key, kind }) =>
                        email_key === wanted.email_key && kind === wanted.kind,
                ),
            listStockAlerts: async () => [stockAlert],
        },
        [PICKUP_MODULE]: { listPickupBookings: async () => bookings },
        [SYSTEM_MODULE]: system,
        [TELEGRAM_MODULE]: {
            listTelegramChats: async () => [
                {
                    bot: 'kitchen',
                    chat_id: '-1000000000001',
                    id: 'tgchat_group',
                    silent: true,
                    topics: { alerts: 7 },
                },
            ],
        },
    };
    const scope = {
        resolve: (name: string) => parts[name],
    } as unknown as MedusaContainer;
    return {
        blocked,
        bookings,
        logger,
        notifications,
        order,
        provider,
        refusals,
        rows,
        scope,
        stockAlert,
        system,
    };
}

export type Road = ReturnType<typeof makeRoad>;
