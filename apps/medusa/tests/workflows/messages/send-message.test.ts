import type * as Emails from '@minomarkt/emails';
import { samples } from '@minomarkt/emails/samples/index';
import { inventFacts } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { captureError } from '@minomarkt/observability/logger';
import { MAIL_MONTHS, MailMonth } from '@minomarkt/shared/mail-month';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { personKeys } from '~/lib/person-key';
import { faultNamed, SendFaultName, throwSendFault } from '~/lib/sending';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import type { MessageRow } from '~/workflows/messages/message-row';
import { openContent, sealContent } from '~/workflows/messages/saved-content';
import {
    sendMessageAgain,
    sendOneMessage,
} from '~/workflows/messages/send-message';
import type * as StaffOrders from '~/workflows/staff-orders/read/read-order';

import { makeRoad, makeRow, type Road } from './pretend-road';
import {
    KEY,
    pretendEnvironment,
    pretendKey,
    pretendSettings,
} from './pretend-settings';

interface Raised {
    readonly kind: string;
    readonly subject: { event?: string; id: string };
    readonly values: Readonly<Record<string, unknown>>;
}

const { raised, state } = vi.hoisted(() => {
    const state: { settings: Record<string, unknown> } = { settings: {} };
    return {
        raised: [] as Raised[],
        state,
    };
});

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey: async () => pretendKey(),
    readSettings: async (group: string) => state.settings[group],
}));
vi.mock('~/workflows/staff-orders/read/read-order', async (load) => {
    const { assembleOrder } = await load<typeof StaffOrders>();
    return { readOrderToTell: async () => assembleOrder(inventFacts()) };
});
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({
        run: async ({ input }: { input: Raised }) => {
            raised.push(input);
            return { result: { ids: [] } };
        },
    }),
}));
vi.mock('@minomarkt/emails', async (load) => {
    const emails = await load<typeof Emails>();
    const { z } = await import('zod');
    return {
        ...emails,
        CHAT_MESSAGES: emails.makeRegistry([
            emails.defineChatMessage({
                audience: emails.ChatAudience.Everyone,
                buttons: () => [
                    [{ text: 'Open', url: 'https://example.test' }],
                ],
                isProtected: false,
                isSilent: false,
                isStillUseful: () => true,
                kind: 'refund_failed',
                label: 'Terugbetaling mislukt',
                text: () => 'Terugbetaling mislukt',
                topic: 'alerts',
                values: z.object({}),
            }),
        ]),
    };
});

const NOW = new Date('2027-01-09T12:00:00.000Z');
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

let road: Road;

function valuesOf(kind: keyof typeof samples): unknown {
    return samples[kind]?.[0]?.values;
}

function addMail(values: Partial<MessageRow> = {}): MessageRow {
    const row = makeRow({
        values: sealContent({
            shop,
            sms: null,
            values: valuesOf('order_ready'),
        }),
        ...values,
    });
    road.rows.push(row);
    return row;
}

function addSms(): MessageRow {
    return addMail({
        channel: 'sms',
        key: 'order:order_1:order_ready_sms',
        kind: 'order_ready_sms',
        receiver: PHONE,
        values: sealContent({
            shop,
            sms: null,
            values: valuesOf('order_ready_sms'),
        }),
    });
}

function addConfirmation(phone: string | null = PHONE): MessageRow {
    road.order.state = 'received';
    return addMail({
        key: 'order:order_1:order_confirmed',
        kind: 'order_confirmed',
        values: sealContent({
            shop,
            sms: { phone, values: valuesOf('order_confirmed_sms') },
            values: valuesOf('order_confirmed'),
        }),
    });
}

function refuseWith(
    name: SendFaultName,
    details: Parameters<typeof faultNamed>[1] = {},
): void {
    road.provider.mockImplementation(async () =>
        throwSendFault(faultNamed(name, details)),
    );
}

function minutesLater(minutes: number): Date {
    return new Date(Date.now() + minutes * 60_000);
}

async function send() {
    return (await sendOneMessage(road.scope, { messageId: 'msg_1' }))?.state;
}

async function sendAgain() {
    return (await sendMessageAgain(road.scope, 'msg_1')).state;
}

async function sendUntilClosed(row: MessageRow): Promise<void> {
    for (let turn = 1; turn <= 8 && row.state === 'open'; turn += 1) {
        vi.setSystemTime(row.due_at);
        await send();
    }
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    vi.mocked(captureError).mockReset();
    raised.length = 0;
    state.settings = pretendSettings();
    road = makeRoad();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('sending', () => {
    it('sends a mail with key, tag and sender and empties it', async () => {
        const row = addMail();
        expect(await send()).toBe('sent');
        expect(road.provider).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                channel: 'email',
                content: expect.objectContaining({
                    html: expect.stringContaining('<') as unknown,
                    replyTo: 'winkel@example.test',
                }) as unknown,
                from: '"Voorbeeldwinkel" <winkel@example.test>',
                idempotency_key: row.key,
                provider_data: {
                    key: row.key,
                    message: 'msg_1',
                    route: 'outgoing',
                },
                template: 'order_ready',
                to: 'anna@example.test',
            }),
        );
        expect(row).toMatchObject({
            sent_at: NOW,
            service_number: 'service-1',
            values: null,
        });
    });

    it('sends an alert to its chat and topic, silent as the chat', async () => {
        addMail({
            channel: 'telegram',
            key: 'alert:refund_failed:order_1:tgchat_group',
            kind: 'refund_failed',
            place: 'tgchat_group',
            receiver: null,
            values: sealContent({ shop, sms: null, values: {} }),
        });
        expect(await send()).toBe('sent');
        expect(road.provider.mock.calls[0]?.[0]?.content.text).toContain(
            'anna@example.test',
        );
        expect(road.provider.mock.calls[0]?.[0]).toMatchObject({
            provider_data: {
                bot: 'kitchen',
                isProtected: true,
                isSilent: true,
                topic: 7,
            },
            to: '-1000000000001',
        });
    });

    it('warns when four fifths of the month are used', async () => {
        addMail();
        road.rows.push(
            ...Array.from({ length: 239 }, (_, sent) =>
                makeRow({ id: `sent_${sent}`, state: 'sent' }),
            ),
        );
        expect(await send()).toBe('sent');
        expect(raised).toMatchObject([
            {
                kind: 'mail_limit_reached',
                subject: { id: 'mail_month_all:2027-01' },
            },
        ]);
    });

    it('lets one of two workers send', async () => {
        addMail();
        await Promise.all([send(), send()]);
        expect(road.provider).toHaveBeenCalledOnce();
    });

    it('waits for its moment', async () => {
        addMail({ due_at: minutesLater(5) });
        expect(await send()).toBe('open');
        expect(road.provider).not.toHaveBeenCalled();
    });

    it('does not send what is too late to be useful', async () => {
        road.order.state = 'picked_up';
        const row = addMail();
        expect(await send()).toBe('not_needed');
        expect(road.provider).not.toHaveBeenCalled();
        expect(row.values).toBeNull();
    });
});

describe('a mail that its receiver refused while it waited', () => {
    const PERSON = 'invented-email-key';

    function addWaiting(
        kind:
            | 'order_reminder'
            | 'review_request'
            | 'stock_alert_back'
            | 'stock_alert_confirmed',
        subject = 'order:order_1',
    ): MessageRow {
        return addMail({
            key: `test:${kind}`,
            kind,
            last_error: SendFaultName.MailsRefused,
            person: PERSON,
            subject,
            values: sealContent({ shop, sms: null, values: valuesOf(kind) }),
        });
    }

    function pickedUp(days: number): void {
        road.order.state = 'picked_up';
        road.order.picked_up_at = minutesLater(-days * 24 * 60);
    }

    it('does not go when it asks for a review', async () => {
        pickedUp(1);
        road.refusals.push({ email_key: PERSON, kind: 'review' });
        const row = addWaiting('review_request');
        expect(await send()).toBe('not_needed');
        expect(row).toMatchObject({ last_error: 'refused', values: null });
        expect(road.provider).not.toHaveBeenCalled();
    });

    it('does not go when it is a reminder', async () => {
        road.order.state = 'received';
        road.bookings.push({
            ends_at: minutesLater(135),
            starts_at: minutesLater(120),
        });
        road.refusals.push({ email_key: PERSON, kind: 'reminder' });
        addWaiting('order_reminder');
        expect(await send()).toBe('not_needed');
    });

    it.each(['stock_alert_back', 'stock_alert_confirmed'] as const)(
        'does not go when it is %s of an alert that was stopped',
        async (kind) => {
            road.stockAlert.stopped_at = NOW;
            addWaiting(kind, 'stock_alert:stockal_1');
            expect(await send()).toBe('not_needed');
        },
    );

    it('goes when only another kind was refused', async () => {
        pickedUp(1);
        road.refusals.push({ email_key: PERSON, kind: 'reminder' });
        addWaiting('review_request');
        expect(await send()).toBe('sent');
    });

    it('asks for no review when 7 days are over', async () => {
        pickedUp(8);
        const row = addWaiting('review_request');
        expect(await send()).toBe('not_needed');
        expect(row.last_error).toBe('late');
    });

    it('asks for a review at once when staff want it later', async () => {
        pickedUp(20);
        addWaiting('review_request').last_error = null;
        expect(await send()).toBe('sent');
    });
});

describe('a message that waited while the pickup time changed', () => {
    const EARLIER_TIME = /18:00/;
    const PRESENT_TIME = /18:30/;

    beforeEach(() => {
        road.bookings.push({
            ends_at: new Date('2027-01-09T17:45:00.000Z'),
            starts_at: new Date('2027-01-09T17:30:00.000Z'),
        });
    });

    it.each(['order_confirmed', 'order_details', 'order_reminder'] as const)(
        'the mail %s goes with the present time',
        async (kind) => {
            road.order.state = 'received';
            addMail({
                kind,
                values: sealContent({
                    shop,
                    sms: null,
                    values: valuesOf(kind),
                }),
            });
            expect(await send()).toBe('sent');
            const { html, text } = road.provider.mock.calls[0]?.[0].content as {
                html: string;
                text: string;
            };
            expect(html).toMatch(PRESENT_TIME);
            expect(text).toMatch(PRESENT_TIME);
            expect(text).not.toMatch(EARLIER_TIME);
        },
    );

    it('the confirmation by SMS goes with the present time', async () => {
        road.order.state = 'received';
        addMail({
            channel: 'sms',
            kind: 'order_confirmed_sms',
            receiver: PHONE,
            values: sealContent({
                shop,
                sms: null,
                values: valuesOf('order_confirmed_sms'),
            }),
        });
        expect(await send()).toBe('sent');
        expect(road.provider.mock.calls[0]?.[0]).toMatchObject({
            content: { text: expect.stringMatching(PRESENT_TIME) as unknown },
        });
    });

    it.each([
        ['18:15', 'not_needed'],
        ['18:30', 'sent'],
    ])('the delay to %s is %s', async (start, end) => {
        road.order.state = 'preparing';
        addMail({
            channel: 'sms',
            kind: 'order_delayed_sms',
            receiver: PHONE,
            values: sealContent({
                shop,
                sms: null,
                values: { name: 'Noor', number: '1042', start },
            }),
        });
        expect(await send()).toBe(end);
    });
});

describe('a worker that stopped', () => {
    it('before sending: the next one sends', async () => {
        addMail({
            attempts: 1,
            lease_until: minutesLater(-1),
            state: 'sending',
        });
        expect(await send()).toBe('sent');
        expect(road.provider).toHaveBeenCalledOnce();
    });

    it('halfway: the next one sends with the same key', async () => {
        const row = addMail({
            attempts: 1,
            lease_until: minutesLater(-1),
            state: 'sending',
        });
        road.notifications.push({
            created_at: minutesLater(-6),
            external_id: null,
            id: 'noti_1',
            idempotency_key: row.key,
            status: 'pending',
        });
        expect(await send()).toBe('sent');
        expect(road.provider.mock.calls[0]?.[0].idempotency_key).toBe(row.key);
    });

    it('after sending: the next one only closes', async () => {
        const row = addMail({
            attempts: 1,
            lease_until: minutesLater(-1),
            state: 'sending',
        });
        road.notifications.push({
            created_at: minutesLater(-6),
            external_id: 'service-9',
            id: 'noti_1',
            idempotency_key: row.key,
            status: 'success',
        });
        expect(await send()).toBe('sent');
        expect(road.provider).not.toHaveBeenCalled();
        expect(row.service_number).toBe('service-9');
    });

    it('is not disturbed within its lease', async () => {
        addMail({
            attempts: 1,
            lease_until: minutesLater(4),
            state: 'sending',
        });
        await send();
        expect(road.provider).not.toHaveBeenCalled();
    });
});

describe('a service that does not answer', () => {
    it('gets a mail six times, and then staff get one alert', async () => {
        refuseWith(SendFaultName.NoAnswer, { status: 503 });
        const row = addMail();
        await sendUntilClosed(row);
        expect(road.provider).toHaveBeenCalledTimes(6);
        expect(row).toMatchObject({
            last_error: 'no_answer 503',
            state: 'failed',
        });
        expect(raised).toEqual([
            {
                kind: 'message_failed',
                subject: { event: 'msg_1', id: 'order_1', type: 'order' },
                values: {
                    channel: 'email',
                    lastTriedAt: expect.any(String) as unknown,
                    message: 'Klaar om op te halen',
                    orderNumber: '1042',
                },
            },
        ]);
    });

    it('gets an SMS no more after the 3 hours of its key', async () => {
        refuseWith(SendFaultName.NoAnswer);
        const row = addSms();
        await sendUntilClosed(row);
        expect(road.provider).toHaveBeenCalledTimes(5);
        expect(row.state).toBe('failed');
        expect(raised).toMatchObject([
            {
                kind: 'sms_failed',
                values: { fault: 'refused', number: '1042', phone: PHONE },
            },
        ]);
    });

    it('remembers one unknown answer among clear refusals', async () => {
        refuseWith(SendFaultName.TooMany);
        road.provider.mockImplementationOnce(async () =>
            throwSendFault(faultNamed(SendFaultName.NoAnswer)),
        );
        await sendUntilClosed(addSms());
        expect(road.provider).toHaveBeenCalledTimes(5);
    });

    it('gets an SMS a sixth time after only clear refusals', async () => {
        refuseWith(SendFaultName.TooMany);
        await sendUntilClosed(addSms());
        expect(road.provider).toHaveBeenCalledTimes(6);
    });

    it('waits as long as the service asks', async () => {
        refuseWith(SendFaultName.TooMany, { waitSeconds: 900 });
        const row = addMail();
        expect(await send()).toBe('open');
        expect(row.due_at).toEqual(minutesLater(15));
    });
});

describe('a refusal', () => {
    it.each([
        [SendFaultName.KeyMissing, 'missing'],
        [SendFaultName.KeyRefused, 'refused'],
        [SendFaultName.NoCredit, 'no_credit'],
    ])('for %s alerts at once and waits', async (name, fault) => {
        refuseWith(name);
        addSms();
        expect(await send()).toBe('open');
        expect(raised).toMatchObject([
            {
                kind: 'keys_unreadable',
                subject: { id: 'bird:2027-01-09' },
                values: { fault, service: 'bird' },
            },
        ]);
    });

    it('of every mail waits until there is room again', async () => {
        refuseWith(SendFaultName.MailsRefused);
        const row = addMail();
        for (let hour = 0; hour < 24; hour += 1) {
            expect(await send()).toBe('open');
            expect(row.due_at).toEqual(minutesLater(60));
            vi.setSystemTime(row.due_at);
        }
        expect(row).toMatchObject({
            attempts: 0,
            last_error: 'mails_refused',
        });
        expect(row.values).not.toBeNull();
        expect(raised[0]).toMatchObject({
            kind: 'keys_unreadable',
            subject: { id: 'lettermint:2027-01-09' },
            values: { fault: 'mails_refused', service: 'lettermint' },
        });
        expect(raised.every(({ kind }) => kind === 'keys_unreadable')).toBe(
            true,
        );
        road.provider.mockImplementation(async () => 'service-1');
        expect(await send()).toBe('sent');
    });

    it('of every mail ends after a month, and tells staff', async () => {
        refuseWith(SendFaultName.MailsRefused);
        const row = addMail({ created_at: minutesLater(-32 * 24 * 60) });
        await sendUntilClosed(row);
        expect(row.state).toBe('failed');
        expect(raised.at(-1)).toMatchObject({ kind: 'message_failed' });
    });

    it('for a wrong number asks staff to call at once', async () => {
        refuseWith(SendFaultName.ReceiverWrong);
        addSms();
        expect(await send()).toBe('failed');
        expect(raised).toMatchObject([{ kind: 'sms_failed' }]);
    });

    it('for a wrong address closes the mail without an alert', async () => {
        refuseWith(SendFaultName.ReceiverWrong);
        addMail();
        expect(await send()).toBe('failed');
        expect(raised).toEqual([]);
    });

    it('for our own fault goes to Sentry and staff', async () => {
        refuseWith(SendFaultName.Rejected);
        addMail();
        expect(await send()).toBe('failed');
        expect(captureError).toHaveBeenCalledOnce();
        expect(raised).toMatchObject([{ kind: 'message_failed' }]);
    });

    it('of an alert never raises another', async () => {
        refuseWith(SendFaultName.Rejected);
        addMail({ key: 'alert:refund_failed:order_1:mailbox' });
        expect(await send()).toBe('failed');
        expect(raised).toEqual([]);
        expect(captureError).toHaveBeenCalledTimes(2);
    });

    it('in a test shop closes the message quietly', async () => {
        refuseWith(SendFaultName.HeldBack);
        addMail();
        expect(await send()).toBe('not_needed');
        expect(raised).toEqual([]);
    });
});

describe('secondary alert mail', () => {
    function addAlert(): MessageRow {
        return addMail({
            key: 'alert:card_unavailable:card_1:mailbox',
            kind: 'shop_technical',
            place: 'mailbox',
            subject: 'service:card_1',
            values: sealContent({
                checkMailLimit: true,
                shop,
                sms: null,
                values: { alert: 'card_unavailable' },
            }),
        });
    }

    it.each(['mailbox', 'quota'])('retries a failed %s read', async (part) => {
        const row = addAlert();
        const error = new Error('Read failed');
        if (part === 'mailbox') {
            const people = road.scope.resolve<PeopleService>(PEOPLE_MODULE);
            vi.spyOn(people, 'listBlockedAddresses').mockRejectedValueOnce(
                error,
            );
        } else {
            const read = road.system.listMessages;
            const spy = vi.spyOn(road.system, 'listMessages');
            spy.mockImplementation(async (filter) => {
                if (typeof filter.id === 'object') {
                    spy.mockRestore();
                    throw error;
                }
                return read(filter);
            });
        }
        expect(await send()).toBe('open');
        expect(road.provider).not.toHaveBeenCalled();
        vi.setSystemTime(row.due_at);
        expect(await send()).toBe('sent');
        expect(road.provider).toHaveBeenCalledTimes(1);
    });

    it.each([true, false])('excludes itself when full=%s', async (full) => {
        const row = addAlert();
        const count = MAIL_MONTHS[MailMonth.Shop] - (full ? 0 : 1);
        for (let i = 0; i < count; i += 1) {
            addMail({ id: `msg_other_${i}`, kind: row.kind });
        }
        expect(await send()).toBe(full ? 'not_needed' : 'sent');
        expect(road.provider).toHaveBeenCalledTimes(full ? 0 : 1);
        if (full) {
            expect(row.last_error).toBe('mail_limit');
            expect(raised).toMatchObject([
                {
                    kind: 'mail_limit_reached',
                    values: { limit: MailMonth.Shop },
                },
            ]);
        }
    });
});

describe('an address that was blocked in between', () => {
    beforeEach(() => {
        const { emailKey = '' } = personKeys(
            { email: 'anna@example.test' },
            KEY,
        );
        road.blocked.add(emailKey);
    });

    it('gets the SMS of the same message at once', async () => {
        const row = addConfirmation();
        expect(await send()).toBe('sent');
        expect(road.provider).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                channel: 'sms',
                idempotency_key: 'order:order_1:order_confirmed_sms',
                to: PHONE,
            }),
        );
        expect(row).toMatchObject({
            key: 'order:order_1:order_confirmed_sms',
            kind: 'order_confirmed_sms',
        });
    });

    it('asks staff to call without a number', async () => {
        const row = addConfirmation(null);
        expect(await send()).toBe('not_needed');
        expect(row.result).toBe('no_address');
        expect(raised).toMatchObject([
            { kind: 'sms_failed', values: { fault: 'no_number' } },
        ]);
    });

    it('gets no SMS while the owner has switched them off', async () => {
        state.settings = pretendSettings({}, false);
        const row = addConfirmation();
        expect(await send()).toBe('not_needed');
        expect(row).toMatchObject({
            channel: 'email',
            kind: 'order_confirmed',
            result: 'no_address',
        });
        expect(road.provider).not.toHaveBeenCalled();
    });

    it('gets no second SMS when the first one is there already', async () => {
        const row = addConfirmation();
        road.rows.push(
            makeRow({
                channel: 'sms',
                id: 'msg_2',
                key: 'order:order_1:order_confirmed_sms',
                kind: 'order_confirmed_sms',
                state: 'sent',
            }),
        );
        expect(await send()).toBe('not_needed');
        expect(row.kind).toBe('order_confirmed');
        expect(road.provider).not.toHaveBeenCalled();
    });

    it('gets nothing when the message has no SMS', async () => {
        const row = addMail();
        expect(await send()).toBe('not_needed');
        expect(row.result).toBe('no_address');
        expect(road.provider).not.toHaveBeenCalled();
    });
});

describe('a shop without an email address', () => {
    beforeEach(() => {
        const settings = pretendSettings();
        state.settings = {
            ...settings,
            company: { ...settings.company, email: '' },
        };
    });

    it('keeps its mail, alerts, and sends when it is filled', async () => {
        const row = addMail({
            values: sealContent({
                shop: { ...shop, email: '' },
                sms: null,
                values: valuesOf('order_ready'),
            }),
        });
        for (let turn = 1; turn <= 10; turn += 1) {
            vi.setSystemTime(row.due_at);
            expect(await send()).toBe('open');
        }
        expect(row).toMatchObject({ attempts: 0, last_error: 'no_sender' });
        expect(raised[0]).toMatchObject({
            kind: 'message_failed',
            subject: { event: '2027-01-09', id: 'company.email' },
        });
        state.settings = pretendSettings();
        vi.setSystemTime(row.due_at);
        expect(await send()).toBe('sent');
    });
});

describe('trying again by hand', () => {
    it('starts a failed message from the beginning', async () => {
        refuseWith(SendFaultName.Rejected);
        const row = addMail();
        await send();
        road.provider.mockResolvedValue('service-2');
        expect(await sendAgain()).toBe('sent');
        expect(row.service_number).toBe('service-2');
    });

    it('sends an SMS whose earlier answer is unknown', async () => {
        refuseWith(SendFaultName.NoAnswer);
        const row = addSms();
        await sendUntilClosed(row);
        expect(openContent(row.values ?? '').mayBeSent).toBe(true);
        road.provider.mockResolvedValue('service-2');
        expect(await sendAgain()).toBe('sent');
    });

    it('says that a message was sent already', async () => {
        addMail();
        await send();
        await expect(sendAgain()).rejects.toMatchObject({
            code: 'shop:already_done',
        });
        expect(road.provider).toHaveBeenCalledOnce();
    });

    it('refuses a message that is still waiting', async () => {
        addMail();
        await expect(sendAgain()).rejects.toMatchObject({
            code: 'shop:not_possible_now',
        });
        expect(road.provider).not.toHaveBeenCalled();
    });

    it('does not send what is no longer useful', async () => {
        refuseWith(SendFaultName.Rejected);
        addMail();
        await send();
        road.order.state = 'picked_up';
        expect(await sendAgain()).toBe('not_needed');
        expect(road.provider).toHaveBeenCalledOnce();
    });

    it('sends once for two presses', async () => {
        refuseWith(SendFaultName.Rejected);
        addMail();
        await send();
        road.provider.mockClear();
        road.provider.mockResolvedValue('service-2');
        const presses = await Promise.allSettled([sendAgain(), sendAgain()]);
        expect(presses.map(({ status }) => status).toSorted()).toEqual([
            'fulfilled',
            'rejected',
        ]);
        expect(road.provider).toHaveBeenCalledOnce();
    });
});
