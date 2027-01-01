import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { pretendEventBus } from '@minomarkt/medusa/tests/workflows/pretend-event-bus';
import {
    AlertGroup,
    GROUPS_OF_NEW_CHAT,
} from '@minomarkt/shared/values/message-kinds';
import { vi } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import { PEOPLE_MODULE } from '~/modules/people/index';
import { STAFF_MODULE } from '~/modules/staff/index';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { AddedMessage, NewMessage } from '~/modules/system/service';
import { TELEGRAM_MODULE } from '~/modules/telegram/index';

export interface PretendChat {
    readonly alerts: readonly AlertGroup[];
    readonly bot: string;
    readonly chat_id: string;
    readonly forms: readonly string[];
    readonly id: string;
    readonly last_fault: string | null;
}

export interface Pretend {
    readonly blocked: Set<string>;
    readonly chats: PretendChat[];
    readonly contact: Record<string, unknown>;
    readonly emit: ReturnType<typeof vi.fn>;
    readonly languages: {
        customer: string | null;
        order: string;
        request: string;
    };
    readonly logger: { error: ReturnType<typeof vi.fn> };
    readonly mailsOfMonth: { kind: string }[];
    readonly rows: AddedMessage[];
    readonly scope: MedusaContainer;
}

export const CHATS: readonly PretendChat[] = [
    {
        alerts: GROUPS_OF_NEW_CHAT,
        bot: 'kitchen',
        chat_id: '-1000000000001',
        forms: ['catering', 'contact'],
        id: 'tgchat_group',
        last_fault: null,
    },
    {
        alerts: Object.values(AlertGroup),
        bot: 'kitchen',
        chat_id: '1001',
        forms: [],
        id: 'tgchat_owner',
        last_fault: null,
    },
    {
        alerts: GROUPS_OF_NEW_CHAT,
        bot: 'kitchen',
        chat_id: '1002',
        forms: [],
        id: 'tgchat_staff',
        last_fault: null,
    },
    {
        alerts: Object.values(AlertGroup),
        bot: 'off',
        chat_id: '1001',
        forms: [],
        id: 'tgchat_bot_off',
        last_fault: null,
    },
];

export function makePretend(): Pretend {
    const rows: AddedMessage[] = [];
    const chats: PretendChat[] = [];
    const blocked = new Set<string>();
    const contact: Record<string, unknown> = {
        email: 'anna@example.test',
        shipping_address: { phone: '0612345678' },
    };
    const emit = vi.fn();
    const languages: Pretend['languages'] = {
        customer: null,
        order: 'nl',
        request: 'nl',
    };
    const logger = { error: vi.fn() };
    const mailsOfMonth: Pretend['mailsOfMonth'] = [];
    const scope = createMedusaContainer();
    scope.register(
        SYSTEM_MODULE,
        asValue({
            addMessages: async (messages: readonly NewMessage[]) => {
                const added = messages
                    .filter(({ key }) => rows.every((row) => row.key !== key))
                    .map((message, index) => ({
                        ...message,
                        id: `msg_${rows.length + index + 1}`,
                    }));
                rows.push(...added);
                return added;
            },
            listMessages: async ({ key }: { key?: string[] }) =>
                key === undefined
                    ? mailsOfMonth
                    : rows.filter((row) => key.includes(row.key)),
            removeUnsentMessages: async (ids: readonly string[]) => {
                const kept = rows.filter(
                    ({ channel, id, state }) =>
                        !ids.includes(id) ||
                        (channel !== 'dashboard' &&
                            (state === 'sending' || state === 'sent')),
                );
                rows.splice(0, rows.length, ...kept);
            },
        }),
    );
    scope.register(
        PEOPLE_MODULE,
        asValue({
            listBlockedAddresses: async ({
                email_key,
            }: {
                email_key: string | string[];
            }) =>
                [email_key]
                    .flat()
                    .filter((key) => blocked.has(key))
                    .map((key) => ({ email_key: key, id: 'blocked_1' })),
            listCustomerProfiles: async () =>
                languages.customer === null
                    ? []
                    : [{ language: languages.customer }],
            listPrivacyRequests: async () => [{ language: languages.request }],
        }),
    );
    scope.register(
        ORDERS_MODULE,
        asValue({
            listOrderRecords: async () => [{ language: languages.order }],
        }),
    );
    scope.register(
        TELEGRAM_MODULE,
        asValue({ listTelegramChats: async () => chats }),
    );
    scope.register(
        STAFF_MODULE,
        asValue({
            listStaffMembers: async () => [
                { accounts: [{ telegram_user_id: '1001' }] },
            ],
        }),
    );
    scope.register(
        ContainerRegistrationKeys.QUERY,
        asValue({ graph: async () => ({ data: [contact] }) }),
    );
    scope.register(ContainerRegistrationKeys.LOGGER, asValue(logger));
    scope.register(Modules.EVENT_BUS, asValue(pretendEventBus(emit)));
    return {
        blocked,
        chats,
        contact,
        emit,
        languages,
        logger,
        mailsOfMonth,
        rows,
        scope,
    };
}
