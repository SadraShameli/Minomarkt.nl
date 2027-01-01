import type * as Emails from '@minomarkt/emails';
import { alertSamples } from '@minomarkt/emails/samples/shop';
import {
    AlertGroup,
    AlertKind,
    GROUPS_OF_NEW_CHAT,
} from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import {
    type AlertInput,
    raiseAlertAlone,
} from '~/workflows/messages/raise-alert';
import { openContent } from '~/workflows/messages/saved-content';

import { CHATS, makePretend, type Pretend } from './pretend-scope';
import { pretendEnvironment, pretendSettings } from './pretend-settings';

const { state } = vi.hoisted(() => {
    const state: { settings: Record<string, unknown> } = { settings: {} };
    return { state };
});

vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async (group: string) => state.settings[group],
}));
vi.mock('@minomarkt/emails', async (load) => {
    const emails = await load<typeof Emails>();
    const { ALERT_VALUES } = await import('@minomarkt/emails/lib/alerts');
    const { AlertKind: Kinds } =
        await import('@minomarkt/shared/values/message-kinds');
    return {
        ...emails,
        CHAT_MESSAGES: emails.makeRegistry(
            Object.values(Kinds).map((kind) =>
                emails.defineChatMessage({
                    audience: emails.ChatAudience.Everyone,
                    buttons: () => [],
                    isProtected: false,
                    isSilent: false,
                    isStillUseful: () => true,
                    kind,
                    label: kind,
                    text: () => kind,
                    topic: 'alerts',
                    values: ALERT_VALUES[kind],
                }),
            ),
        ),
    };
});

let shop: Pretend;

function inputOf(kind: AlertKind, more: Partial<AlertInput> = {}): AlertInput {
    const values = alertSamples[kind][0]?.values;
    if (values === undefined) {
        throw new Error(`No sample for ${kind}`);
    }
    const { alert: _alert, ...rest } = values as Record<string, unknown>;
    return {
        kind,
        subject: { event: 'event_1', id: 'subject_1', type: 'order' },
        values: rest,
        ...more,
    };
}

async function raise(input: AlertInput): Promise<void> {
    await raiseAlertAlone(shop.scope).run({ input });
}

function places(): (string | null)[] {
    return shop.rows.map(({ place }) => place);
}

const IN_EVERY_CHAT = ['tgchat_group', 'tgchat_owner', 'tgchat_staff'];

beforeEach(() => {
    state.settings = pretendSettings();
    shop = makePretend();
    shop.chats.push(...CHATS);
});

describe('raiseAlert', () => {
    it('queues one row per place with the place in the key', async () => {
        await raise(inputOf(AlertKind.RefundFailed));
        expect(shop.rows.map(({ key }) => key)).toEqual(
            ['dashboard', ...IN_EVERY_CHAT, 'mailbox'].map(
                (place) => `alert:refund_failed:subject_1:event_1:${place}`,
            ),
        );
        expect(shop.rows.at(-1)).toMatchObject({
            kind: 'shop_refund_failed',
            receiver: 'mailbox@example.test',
            subject: 'order:subject_1',
        });
    });

    it('keeps Telegram payment warnings without a shop mailbox', async () => {
        state.settings = pretendSettings({ shopMailbox: '' });
        await raise(inputOf(AlertKind.PaymentCheck));
        const open = shop.rows.filter(({ state }) => state === 'open');
        expect(open.map(({ place }) => place)).toEqual(IN_EVERY_CHAT);
    });

    it('gives nothing twice for one event, and a new one again', async () => {
        const input = inputOf(AlertKind.RefundFailed);
        await raise(input);
        await raise(input);
        expect(shop.rows).toHaveLength(5);
        await raise({
            ...input,
            subject: { ...input.subject, event: 'event_2' },
        });
        expect(shop.rows).toHaveLength(10);
    });

    it('closes the row of the dashboard at once, without values', async () => {
        await raise(inputOf(AlertKind.RefundFailed));
        expect(shop.rows[0]).toMatchObject({
            channel: 'dashboard',
            sentAt: expect.any(Date) as unknown,
            state: 'sent',
            values: null,
        });
        const [[events]] = shop.emit.mock.calls as [[unknown[]]];
        expect(events).toHaveLength(4);
    });

    it('adds the kind for a mail that several alerts share', async () => {
        await raise(inputOf(AlertKind.Chargeback));
        const content = openContent(shop.rows.at(-1)?.values ?? '');
        expect(content.values).toMatchObject({ alert: 'chargeback' });
    });

    it.each([
        AlertKind.OrderNew,
        AlertKind.OrderCancelled,
        AlertKind.WelcomeTwice,
    ])('leaves %s to the card in a chat', async (kind) => {
        await raise(inputOf(kind));
        expect(places()).not.toContain('tgchat_group');
    });

    it('tells of a request only where its form was chosen', async () => {
        await raise(inputOf(AlertKind.RequestNew));
        expect(places()).not.toContain('mailbox');
        expect(places()).not.toContain('tgchat_owner');
    });

    it.each([
        ['email', false],
        ['sms', true],
    ])('mails about a failed message by %s: %s', async (channel, isMailed) => {
        shop.chats.length = 0;
        const input = inputOf(AlertKind.MessageFailed);
        await raise({ ...input, values: { ...input.values, channel } });
        expect(places().includes('mailbox')).toBe(isMailed);
    });

    it.each([
        ['lettermint', false],
        ['mollie', true],
    ])('mails about the key of %s: %s', async (service, isMailed) => {
        shop.chats.length = 0;
        const input = inputOf(AlertKind.KeysUnreadable);
        await raise({ ...input, values: { ...input.values, service } });
        expect(places().includes('mailbox')).toBe(isMailed);
    });

    it('never mails that the mails are used up', async () => {
        await raise(inputOf(AlertKind.MailLimitReached));
        expect(places()).toEqual(['dashboard', 'tgchat_owner']);
    });

    it('tells of a fault only where technical alerts were chosen', async () => {
        await raise(inputOf(AlertKind.JobFailed));
        expect(places()).toEqual(['dashboard', 'tgchat_owner']);
    });

    it.each([
        ['no chat chose them', { alerts: [] }],
        ['their only chat is blocked', { last_fault: 'bot_blocked' }],
    ])('tells everybody as well as the mailbox while %s', async (_, change) => {
        shop.chats.splice(
            0,
            shop.chats.length,
            ...CHATS.map((chat) => ({ ...chat, ...change })),
        );
        await raise(inputOf(AlertKind.JobFailed));
        expect(places()).toEqual(['dashboard', ...IN_EVERY_CHAT, 'mailbox']);
        expect(openContent(shop.rows.at(-1)?.values ?? '').checkMailLimit).toBe(
            true,
        );
    });

    it.each([
        [AlertKind.MailLimitReached, {}],
        [AlertKind.KeysUnreadable, { service: 'lettermint' }],
        [AlertKind.MessageFailed, { channel: 'email' }],
    ])(
        'tells every chat of broken mail when no chat chose it: %s',
        async (kind, values) => {
            shop.chats.splice(
                0,
                shop.chats.length,
                ...CHATS.map((chat) => ({
                    ...chat,
                    alerts: GROUPS_OF_NEW_CHAT,
                })),
            );
            const input = inputOf(kind);
            await raise({ ...input, values: { ...input.values, ...values } });
            expect(places()).toEqual(['dashboard', ...IN_EVERY_CHAT]);
        },
    );

    it.each([AlertKind.EraseFailed, AlertKind.FiguresDiffer])(
        'keeps %s with the owners when no chat chose it',
        async (kind) => {
            shop.chats.splice(
                0,
                shop.chats.length,
                ...CHATS.map((chat) => ({
                    ...chat,
                    alerts: GROUPS_OF_NEW_CHAT,
                })),
            );
            await raise(inputOf(kind));
            expect(places()).toContain('tgchat_owner');
            expect(places()).not.toContain('tgchat_group');
            expect(places()).not.toContain('tgchat_staff');
        },
    );

    it('also mails that Telegram itself does not work', async () => {
        const input = inputOf(AlertKind.KeysUnreadable);
        await raise({
            ...input,
            values: { ...input.values, service: 'telegram' },
        });
        expect(places()).toEqual(['dashboard', 'tgchat_owner', 'mailbox']);
    });

    it('passes over a blocked chat only in the alert about it', async () => {
        shop.chats.splice(
            0,
            shop.chats.length,
            ...CHATS.map((chat) =>
                chat.id === 'tgchat_staff'
                    ? {
                          ...chat,
                          alerts: [AlertGroup.Orders, AlertGroup.Technical],
                          last_fault: 'bot_blocked',
                      }
                    : chat,
            ),
        );
        await raise(inputOf(AlertKind.BotBlocked));
        expect(places()).toEqual(['dashboard', 'tgchat_owner']);
        shop.rows.length = 0;
        await raise(inputOf(AlertKind.RefundFailed));
        expect(places()).toContain('tgchat_staff');
    });

    it('asks a new mailbox itself to confirm', async () => {
        await raise(
            inputOf(AlertKind.MailboxConfirm, {
                mailbox: 'new@example.test',
            }),
        );
        expect(shop.rows.at(-1)?.receiver).toBe('new@example.test');
    });

    it('keeps order mail on when the chat alert is off', async () => {
        state.settings = pretendSettings({
            chatAlerts: { refund_failed: false },
            kinds: { shop_refund_failed: false },
        });
        await raise(inputOf(AlertKind.RefundFailed));
        expect(places()).toEqual(['dashboard', 'mailbox']);
    });

    it.each([AlertKind.PaymentCheck, AlertKind.OrderCancelled])(
        'keeps %s in the shop mailbox despite an older off setting',
        async (kind) => {
            state.settings = pretendSettings({
                kinds: {
                    shop_payment_check: false,
                    shop_order_cancelled: false,
                },
            });
            await raise(inputOf(kind));
            expect(places()).toContain('mailbox');
        },
    );

    it.each(Object.values(AlertKind))('can raise %s', async (kind) => {
        await raise(inputOf(kind));
        expect(places()).toContain('dashboard');
    });
});

describe('secondary email work', () => {
    it('never waits for mailbox or quota reads before Telegram', async () => {
        const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
        const people = shop.scope.resolve<PeopleService>(PEOPLE_MODULE);
        const quota = vi.spyOn(system, 'listMessages');
        const blocked = vi.spyOn(people, 'listBlockedAddresses');
        await raise(inputOf(AlertKind.StockOut));
        expect(quota).not.toHaveBeenCalled();
        expect(blocked).not.toHaveBeenCalled();
        expect(places()).toEqual(['dashboard', ...IN_EVERY_CHAT, 'mailbox']);
        expect(openContent(shop.rows.at(-1)?.values ?? '').checkMailLimit).toBe(
            true,
        );
    });

    it.each([
        [AlertKind.JobFailed, false],
        [AlertKind.ReviewNew, true],
        [AlertKind.RefundFailed, false],
    ] as const)('keeps %s quota without chats', async (kind, check) => {
        shop.chats.length = 0;
        await raise(inputOf(kind));
        const mail = shop.rows.find(({ place }) => place === 'mailbox');
        expect(openContent(mail?.values ?? '').checkMailLimit).toBe(check);
    });
});
