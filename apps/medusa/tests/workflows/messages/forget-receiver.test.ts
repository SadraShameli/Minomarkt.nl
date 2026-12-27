import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { matching } from '@minomarkt/medusa/tests/matching';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { personKeys } from '~/lib/person-key';
import { SYSTEM_MODULE } from '~/modules/system/index';
import { forgetReceiver } from '~/workflows/messages/forget-receiver';
import type { MessageRow } from '~/workflows/messages/message-row';
import { peopleIn } from '~/workflows/messages/people-in-content';
import { sealContent } from '~/workflows/messages/saved-content';

import { makeRow } from './pretend-road.ts';
import { KEY, pretendEnvironment } from './pretend-settings.ts';

vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));

const EMAIL = 'anna@example.test';
const PHONE = '+31612345678';

const shop = {
    address: { city: 'Stad', postcode: '1234 AB', street: 'Straat 1' },
    dashboardUrl: 'https://dashboard.example.test/app',
    email: 'winkel@example.test',
    kvk: '00000000',
    logoUrl: null,
    name: 'Voorbeeldwinkel',
    phone: '+31200000000',
    siteUrl: 'https://example.test',
};

interface Notification {
    id: string;
    idempotency_key: string;
    to: string;
}

const forgetOldMessages = vi.fn<(before: Date) => Promise<number>>();

let notifications: Notification[];
let rows: MessageRow[];
let scope: MedusaContainer;

interface Wanted {
    $or: [
        { person: string[] },
        { receiver: string[] },
        { about: { $overlap: string[] } },
    ];
    subject?: string[];
}

interface WantedNotification {
    $or?: [{ idempotency_key: string[] }, { to: string[] }];
}

function sealed(values: object): string {
    return sealContent({ shop, sms: null, values });
}

beforeEach(() => {
    forgetOldMessages.mockReset().mockResolvedValue(0);
    const { emailKey, phoneKey } = personKeys(
        { email: EMAIL, phone: PHONE },
        KEY,
    );
    rows = [
        makeRow({
            id: 'msg_mail',
            key: 'order:order_1:order_ready',
            person: emailKey,
            receiver: 'Anna@Example.test',
            state: 'sent',
        }),
        makeRow({
            channel: 'sms',
            id: 'msg_sms',
            key: 'order:order_1:order_ready_sms',
            person: phoneKey,
            receiver: PHONE,
            state: 'open',
            values: sealed({ name: 'Anna' }),
        }),
        makeRow({
            about: peopleIn({ email: EMAIL, name: 'Anna' }),
            id: 'msg_shop',
            key: 'alert:account_new:cus_1:mailbox',
            person: 'key-of-the-mailbox',
            receiver: 'mailbox@example.test',
            state: 'failed',
            values: sealed({ email: EMAIL, name: 'Anna' }),
        }),
        makeRow({
            about: peopleIn({ email: 'bob@example.test', name: 'Bob' }),
            id: 'msg_other',
            key: 'order:order_2:order_ready',
            person: 'key-of-bob',
            receiver: 'bob@example.test',
            state: 'open',
            values: sealed({ name: 'Bob' }),
        }),
    ];
    notifications = [
        {
            id: 'noti_1',
            idempotency_key: 'order:order_1:order_ready',
            to: 'Anna@Example.test',
        },
        { id: 'noti_2', idempotency_key: 'old', to: EMAIL },
        {
            id: 'noti_3',
            idempotency_key: 'order:order_2:order_ready',
            to: 'bob@example.test',
        },
    ];
    scope = createMedusaContainer();
    scope.register(
        SYSTEM_MODULE,
        asValue({
            forgetOldMessages,
            listMessages: async ({ $or, subject }: Wanted) =>
                rows.filter(
                    (row) =>
                        (subject?.includes(row.subject) ?? true) &&
                        ($or[0].person.includes(row.person ?? '') ||
                            $or[1].receiver.includes(row.receiver ?? '') ||
                            $or[2].about.$overlap.some((key) =>
                                row.about.includes(key),
                            )),
                ),
            updateMessages: async (changes: Partial<MessageRow>[]) => {
                for (const { id, ...values } of changes) {
                    Object.assign(
                        rows.find((row) => row.id === id) ?? {},
                        values,
                    );
                }
            },
        }),
    );
    scope.register(
        Modules.NOTIFICATION,
        asValue({
            listNotifications: async ({ $or }: WantedNotification) =>
                notifications.filter(({ idempotency_key, to }) =>
                    $or
                        ? $or[0].idempotency_key.includes(idempotency_key) ||
                          $or[1].to.includes(to)
                        : to !== '',
                ),
            updateNotifications: async (changes: Notification[]) => {
                for (const { id, to } of changes) {
                    Object.assign(
                        notifications.find((one) => one.id === id) ?? {},
                        { to },
                    );
                }
            },
        }),
    );
});

describe('forgetting a person', () => {
    beforeEach(async () => {
        const { result } = await forgetReceiver(scope).run({
            input: { email: EMAIL, phone: '0612345678' },
        });
        expect(result).toEqual({ messages: 3, notifications: 2 });
    });

    it('leaves no address, number or value, and keeps key and time', () => {
        for (const row of rows.slice(0, 3)) {
            expect(row).toMatchObject({
                key: matching(expect.any(String)),
                person: null,
                receiver: null,
                sent_at: null,
                about: [],
                values: null,
            });
            expect(row.due_at).toBeInstanceOf(Date);
        }
        expect(notifications.map(({ to }) => to)).toEqual([
            '',
            '',
            'bob@example.test',
        ]);
    });

    it('never sends what was still waiting', () => {
        expect(rows.map(({ state }) => state)).toEqual([
            'sent',
            'not_needed',
            'failed',
            'open',
        ]);
    });

    it('leaves other people alone', () => {
        expect(rows[3]).toMatchObject({ receiver: 'bob@example.test' });
        expect(rows[3]?.values).not.toBeNull();
    });
});

describe('forgetting an address that is not proven', () => {
    it('touches only the messages about the own orders', async () => {
        rows = [
            makeRow({ id: 'msg_own', key: 'own', receiver: PHONE }),
            makeRow({
                id: 'msg_theirs',
                key: 'theirs',
                receiver: PHONE,
                subject: 'order:order_2',
            }),
        ];
        notifications = [
            { id: 'noti_own', idempotency_key: 'own', to: PHONE },
            { id: 'noti_theirs', idempotency_key: 'theirs', to: PHONE },
        ];
        const { result } = await forgetReceiver(scope).run({
            input: { orderIds: ['order_1'], phone: PHONE },
        });
        expect(result).toEqual({ messages: 1, notifications: 1 });
        expect(rows.map(({ receiver, state }) => [receiver, state])).toEqual([
            [null, 'not_needed'],
            [PHONE, 'open'],
        ]);
        expect(notifications.map(({ to }) => to)).toEqual(['', PHONE]);
    });
});

describe('forgetting by age', () => {
    it('goes on until nothing old is left', async () => {
        forgetOldMessages.mockResolvedValueOnce(500).mockResolvedValueOnce(20);
        const before = new Date('2026-10-11T00:00:00.000Z');
        const { result } = await forgetReceiver(scope).run({
            input: { before },
        });
        expect(result).toEqual({ messages: 520, notifications: 3 });
        expect(forgetOldMessages).toHaveBeenCalledTimes(2);
        expect(forgetOldMessages.mock.calls[0]?.[0]).toEqual(before);
        expect(rows[0]?.receiver).toBe('Anna@Example.test');
    });

    it('does nothing without a person or an age', async () => {
        const { result } = await forgetReceiver(scope).run({ input: {} });
        expect(result).toEqual({ messages: 0, notifications: 0 });
        expect(forgetOldMessages).not.toHaveBeenCalled();
    });
});
