import { alertSamples } from '@minomarkt/emails/samples/shop';
import type * as Emails from '@minomarkt/emails';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type AlertInput,
    raiseAlertAlone,
} from '../../../src/workflows/messages/raise-alert.ts';
import { openContent } from '../../../src/workflows/messages/saved-content.ts';
import { CHATS, makePretend, type Pretend } from './pretend-scope.ts';
import { pretendEnvironment, pretendSettings } from './pretend-settings.ts';

const { state } = vi.hoisted(() => ({
    state: { settings: {} as Record<string, unknown> },
}));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async (group: string) => state.settings[group],
}));
vi.mock('@minomarkt/emails', async (load) => {
    const emails = await load<typeof Emails>();
    const { ALERT_VALUES } = await import('@minomarkt/emails/lib/alerts');
    const { AlertKind: Kinds } = await import(
        '@minomarkt/shared/values/message-kinds'
    );
    const owners = new Set<string>([Kinds.EraseFailed, Kinds.FiguresDiffer]);
    return {
        ...emails,
        CHAT_MESSAGES: emails.makeRegistry(
            Object.values(Kinds).map((kind) =>
                emails.defineChatMessage({
                    audience: owners.has(kind)
                        ? emails.ChatAudience.Owners
                        : emails.ChatAudience.Everyone,
                    buttons: () => [],
                    isProtected: false,
                    isSilent: false,
                    isStillUseful: () => true,
                    kind,
                    label: kind,
                    startsOn: true,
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
    if (typeof values !== 'object' || values === null) {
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
            ['dashboard', 'mailbox', ...IN_EVERY_CHAT].map(
                (place) => `alert:refund_failed:subject_1:event_1:${place}`,
            ),
        );
        expect(shop.rows[1]).toMatchObject({
            kind: 'shop_refund_failed',
            receiver: 'mailbox@example.test',
            subject: 'order:subject_1',
        });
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

    it('always tells staff about a request to withdraw', async () => {
        state.settings = pretendSettings({
            chatAlerts: { withdrawal: false },
            kinds: { shop_withdrawal: false },
        });
        await raise(inputOf(AlertKind.Withdrawal));
        expect(places()).toEqual(['dashboard', 'mailbox', ...IN_EVERY_CHAT]);
    });

    it('closes the row of the dashboard at once, without values', async () => {
        await raise(inputOf(AlertKind.RefundFailed));
        expect(shop.rows[0]).toMatchObject({
            channel: 'dashboard',
            sentAt: expect.any(Date),
            state: 'sent',
            values: null,
        });
        const [[events]] = shop.emit.mock.calls as [[unknown[]]];
        expect(events).toHaveLength(4);
    });

    it('adds the kind for a mail that several alerts share', async () => {
        await raise(inputOf(AlertKind.Chargeback));
        expect(openContent(shop.rows[1]?.values ?? '').values).toMatchObject({
            alert: 'chargeback',
        });
    });

    it.each([AlertKind.OrderNew, AlertKind.OrderCancelled, AlertKind.WelcomeTwice])(
        'leaves %s to the card in a chat',
        async (kind) => {
            await raise(inputOf(kind));
            expect(places()).not.toContain('tgchat_group');
        },
    );

    it('tells only owners what is only for them', async () => {
        await raise(inputOf(AlertKind.EraseFailed));
        expect(places()).toEqual(['dashboard', 'mailbox', 'tgchat_owner']);
    });

    it('tells of a request only where its form was chosen', async () => {
        await raise(inputOf(AlertKind.RequestNew));
        expect(places()).not.toContain('mailbox');
        expect(places()).not.toContain('tgchat_owner');
    });

    it.each([
        ['email', false],
        ['sms', true],
    ])(
        'mails about a failed message by %s: %s',
        async (channel, isMailed) => {
            const input = inputOf(AlertKind.MessageFailed);
            await raise({ ...input, values: { ...input.values, channel } });
            expect(places().includes('mailbox')).toBe(isMailed);
        },
    );

    it('passes over a blocked chat only in the alert about it', async () => {
        shop.chats.splice(
            0,
            shop.chats.length,
            ...CHATS.map((chat) =>
                chat.id === 'tgchat_staff'
                    ? { ...chat, last_fault: 'bot_blocked' }
                    : chat,
            ),
        );
        await raise(inputOf(AlertKind.BotBlocked));
        expect(places()).toEqual([
            'dashboard',
            'mailbox',
            'tgchat_group',
            'tgchat_owner',
        ]);
        shop.rows.splice(0);
        await raise(inputOf(AlertKind.RefundFailed));
        expect(places()).toContain('tgchat_staff');
    });

    it('asks a new mailbox itself to confirm', async () => {
        await raise(
            inputOf(AlertKind.MailboxConfirm, {
                mailbox: 'new@example.test',
            }),
        );
        expect(shop.rows[1]?.receiver).toBe('new@example.test');
    });

    it('follows the switch of each place', async () => {
        state.settings = pretendSettings({
            chatAlerts: { refund_failed: false },
            kinds: { shop_refund_failed: false },
        });
        await raise(inputOf(AlertKind.RefundFailed));
        expect(places()).toEqual(['dashboard']);
    });

    it.each(Object.values(AlertKind))('can raise %s', async (kind) => {
        await raise(inputOf(kind));
        expect(places()).toContain('dashboard');
    });
});
