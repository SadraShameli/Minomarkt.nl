import {
    createStep,
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { samples } from '@minomarkt/emails/samples/index';
import { MAIL_MONTHS, MailMonth } from '@minomarkt/shared/mail-month';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { personKeys } from '~/lib/person-key';
import {
    queueMessage,
    type QueueMessageInput,
} from '~/workflows/messages/queue-message';
import { openContent } from '~/workflows/messages/saved-content';

import { CHATS, makePretend, type Pretend } from './pretend-scope';
import {
    KEY,
    pretendEnvironment,
    pretendKey,
    pretendSettings,
} from './pretend-settings';

const { captureError } = vi.hoisted(() => ({
    captureError: vi.fn<(error: Error) => void>(),
}));
const { state } = vi.hoisted(() => {
    const state: { hasKey: boolean; settings: Record<string, unknown> } = {
        hasKey: true,
        settings: {},
    };
    return { state };
});

vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/environment', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey: async () => pretendKey(state.hasKey),
    readSettings: async (group: string) => state.settings[group],
}));

const failWhen = createStep('queue-test-fail', async (fails: boolean) => {
    if (fails) {
        throw new Error('Invented fault');
    }
});

const queue = createWorkflow(
    'queue-test',
    (input: WorkflowData<{ fails: boolean; message: QueueMessageInput }>) => {
        const answer = queueMessage(input.message);
        failWhen(input.fails);
        return new WorkflowResponse(answer);
    },
);

function valuesOf(kind: keyof typeof samples): object {
    const values = samples[kind]?.[0]?.values;
    if (typeof values !== 'object' || values === null) {
        throw new Error(`No sample for ${kind}`);
    }
    return values;
}

const subject = { id: 'order_1', type: 'order' };

const CONFIRMED: QueueMessageInput = {
    key: 'order:order_1:order_confirmed',
    kind: MessageKind.OrderConfirmed,
    smsValues: valuesOf('order_confirmed_sms'),
    subject,
    values: valuesOf('order_confirmed'),
};

const READY_SMS: QueueMessageInput = {
    key: 'order:order_1:order_ready_sms',
    kind: MessageKind.OrderReadySms,
    subject,
    values: valuesOf('order_ready_sms'),
};

let shop: Pretend;

async function run(message: QueueMessageInput, fails = false) {
    const { result } = await queue(shop.scope).run({
        input: { fails, message },
    });
    return result;
}

beforeEach(() => {
    state.hasKey = true;
    state.settings = pretendSettings();
    shop = makePretend();
});

describe('queueMessage', () => {
    it('saves one row and wakes the worker', async () => {
        expect(await run(CONFIRMED)).toEqual({ id: 'msg_1' });
        expect(shop.rows).toHaveLength(1);
        expect(shop.rows[0]).toMatchObject({
            channel: 'email',
            kind: 'order_confirmed',
            person: personKeys({ email: 'anna@example.test' }, KEY).emailKey,
            receiver: 'anna@example.test',
            result: null,
            state: 'open',
            subject: 'order:order_1',
        });
        expect(shop.emit).toHaveBeenCalledExactlyOnceWith([
            expect.objectContaining({
                data: { messageId: 'msg_1' },
                name: 'shop.message.queued',
            }),
        ]);
    });

    it('keeps values, shop and the SMS for later, all encrypted', async () => {
        await run(CONFIRMED);
        const stored = shop.rows[0]?.values ?? '';
        expect(stored).not.toContain('Voorbeeld');
        expect(openContent(stored)).toMatchObject({
            shop: { dashboardUrl: 'https://dashboard.example.test/app' },
            sms: { phone: '+31612345678' },
            values: { order: expect.any(Object) as unknown },
        });
    });

    it('gives the same row for the same key', async () => {
        const first = await run(CONFIRMED);
        expect(await run(CONFIRMED)).toEqual(first);
        expect(shop.rows).toHaveLength(1);
        expect(shop.emit).toHaveBeenCalledOnce();
    });

    it('sends no SMS after the mail when the address is blocked', async () => {
        const first = await run(CONFIRMED);
        const { emailKey = '' } = personKeys(
            { email: 'anna@example.test' },
            KEY,
        );
        shop.blocked.add(emailKey);
        expect(await run(CONFIRMED)).toEqual(first);
        expect(shop.rows).toHaveLength(1);
    });

    it('goes by SMS with its own key without an address', async () => {
        shop.contact.email = null;
        await run(CONFIRMED);
        expect(shop.rows).toHaveLength(1);
        expect(shop.rows[0]).toMatchObject({
            channel: 'sms',
            key: 'order:order_1:order_confirmed_sms',
            kind: 'order_confirmed_sms',
            person: personKeys({ phone: '+31612345678' }, KEY).phoneKey,
            receiver: '+31612345678',
        });
    });

    it('says that nothing went out without an address', async () => {
        shop.contact.email = null;
        const answer = await run({
            key: 'order:order_1:order_ready',
            kind: MessageKind.OrderReady,
            subject,
            values: valuesOf('order_ready'),
        });
        expect(answer).toBe('no_address');
        expect(shop.rows[0]).toMatchObject({
            receiver: null,
            result: 'no_address',
            state: 'not_needed',
            values: null,
        });
        expect(shop.emit).not.toHaveBeenCalled();
    });

    it('asks staff to call without a usable number', async () => {
        shop.contact.shipping_address = { phone: '12' };
        expect(await run(READY_SMS)).toBe('no_address');
        expect(shop.rows.map(({ kind, place }) => [kind, place])).toEqual([
            ['order_ready_sms', null],
            ['sms_failed', 'dashboard'],
            ['shop_sms_failed', 'mailbox'],
        ]);
    });

    it.each([MessageKind.StockAlertBack, MessageKind.StockAlertConfirmed])(
        'sends %s whenever its button is used',
        async (kind) => {
            state.settings = pretendSettings({ kinds: { [kind]: false } });
            await run({
                key: `test:${kind}`,
                kind,
                receiver: 'anna@example.test',
                subject,
                values: valuesOf(kind),
            });
            expect(shop.rows).toHaveLength(1);
        },
    );

    it('writes no row for a kind that is off, except by hand', async () => {
        state.settings = pretendSettings({
            kinds: { order_ready_sms: false },
        });
        expect(await run(READY_SMS)).toBe('off');
        expect(shop.rows).toHaveLength(0);
        expect(await run({ ...READY_SMS, byHand: true })).toEqual({
            id: 'msg_1',
        });
    });

    describe.each([
        ['order_confirmed', 'order_confirmed_sms'],
        ['order_cancelled', 'order_cancelled_sms'],
        ['order_unpaid', 'order_cancelled_sms'],
        ['order_note', 'order_note_sms'],
    ] as const)('%s and %s', (kind, smsKind) => {
        const message: QueueMessageInput = {
            key: `order:order_1:${kind}`,
            kind,
            smsValues: valuesOf(smsKind),
            subject,
            values: valuesOf(kind),
        };

        it('sends the SMS without an address when the mail is off', async () => {
            state.settings = pretendSettings({ kinds: { [kind]: false } });
            shop.contact.email = null;
            expect(await run(message)).toEqual({ id: 'msg_1' });
            expect(shop.rows).toHaveLength(1);
            expect(shop.rows[0]).toMatchObject({
                channel: 'sms',
                kind: smsKind,
            });
        });

        it('sends no SMS to somebody with an address', async () => {
            state.settings = pretendSettings({ kinds: { [kind]: false } });
            expect(await run(message)).toBe('off');
            expect(shop.rows).toHaveLength(0);
        });

        it('sends the mail when the SMS is off', async () => {
            state.settings = pretendSettings({ kinds: { [smsKind]: false } });
            await run(message);
            expect(shop.rows).toHaveLength(1);
            expect(shop.rows[0]).toMatchObject({ channel: 'email', kind });
        });

        it('shows staff that nothing went out without an address', async () => {
            state.settings = pretendSettings({ kinds: { [smsKind]: false } });
            shop.contact.email = null;
            expect(await run(message)).toBe('no_address');
            expect(shop.rows).toHaveLength(1);
            expect(shop.rows[0]).toMatchObject({
                kind,
                result: 'no_address',
                state: 'not_needed',
            });
        });

        it('sends nothing when both are off', async () => {
            state.settings = pretendSettings({
                kinds: { [kind]: false, [smsKind]: false },
            });
            shop.contact.email = null;
            expect(await run(message)).toBe('off');
            expect(shop.rows).toHaveLength(0);
        });
    });

    it.each([
        ['is off', false, true],
        ['has no key', true, false],
    ])('sends no SMS and no alert when SMS %s', async (_, isOn, hasKey) => {
        state.settings = pretendSettings({}, isOn);
        state.hasKey = hasKey;
        expect(await run({ ...READY_SMS, byHand: true })).toBe('off');
        shop.contact.email = null;
        expect(await run(CONFIRMED)).toBe('no_address');
        expect(shop.rows).toHaveLength(1);
        expect(shop.rows[0]).toMatchObject({ channel: 'email' });
    });

    it.each([
        ['a chat that does not exist', 'tgchat_gone'],
        ['a chat of a bot that is off', 'tgchat_bot_off'],
    ])('queues no line for %s', async (_name, place) => {
        shop.chats.push(...CHATS);
        const answer = await run({
            key: `log:action_1:${place}`,
            kind: MessageKind.StaffLog,
            place,
            subject: { id: 'action_1', type: 'action' },
            values: {},
        });
        expect(answer).toBe('off');
        expect(shop.rows).toHaveLength(0);
    });

    it('waits for its moment without waking the worker', async () => {
        await run({ ...READY_SMS, dueAt: '2099-01-09T12:00:00.000Z' });
        expect(shop.rows[0]?.dueAt).toEqual(
            new Date('2099-01-09T12:00:00.000Z'),
        );
        expect(shop.emit).not.toHaveBeenCalled();
    });

    it('sends to the receiver that is named, not to the subject', async () => {
        await run({
            key: 'account:email_changed:change_1',
            kind: MessageKind.EmailChanged,
            subject: { id: 'cus_1', type: 'customer' },
            receiver: 'old@example.test',
            values: valuesOf('email_changed'),
        });
        expect(shop.rows[0]?.receiver).toBe('old@example.test');
    });

    it('never falls back to the subject for an empty receiver', async () => {
        const answer = await run({
            key: 'request:request_1:form_receipt',
            kind: MessageKind.FormReceipt,
            receiver: null,
            subject: { id: 'request_1', type: 'request' },
            values: valuesOf('form_receipt'),
        });
        expect(answer).toBe('no_address');
    });

    it('sends a mail for the shop to its mailbox', async () => {
        await run({
            key: 'request:request_1:shop_form_new',
            kind: MessageKind.ShopFormNew,
            subject: { id: 'request_1', type: 'request' },
            values: valuesOf('shop_form_new'),
        });
        expect(shop.rows[0]?.receiver).toBe('mailbox@example.test');
    });

    it.each([
        ['wrong values', { ...CONFIRMED, values: {} }],
        ['no values for the SMS', { ...CONFIRMED, smsValues: undefined }],
        [
            'nobody to send to',
            { ...READY_SMS, subject: { id: 'link_1', type: 'link' } },
        ],
    ])('stops the workflow with %s', async (_name, message) => {
        await expect(run(message as QueueMessageInput)).rejects.toBeDefined();
        expect(shop.rows).toHaveLength(0);
    });

    it('leaves no row behind when the workflow is undone', async () => {
        await expect(run(CONFIRMED, true)).rejects.toMatchObject({
            message: 'Invented fault',
        });
        expect(shop.rows).toHaveLength(0);
    });

    it('keeps the row of an earlier workflow', async () => {
        await run(CONFIRMED);
        await expect(run(CONFIRMED, true)).rejects.toBeDefined();
        expect(shop.rows).toHaveLength(1);
    });

    it('goes on when the worker cannot be woken', async () => {
        shop.emit.mockRejectedValue(new Error('anna@example.test'));
        expect(await run(CONFIRMED)).toEqual({ id: 'msg_1' });
        const [[error] = []] = captureError.mock.calls;
        expect(error?.message).toContain('The worker was not woken');
        expect(error?.message).not.toContain('anna');
    });
});

describe('a mail when the mails of its part are used', () => {
    const toPerson = (
        kind:
            | typeof MessageKind.PasswordChanged
            | typeof MessageKind.StockAlertBack,
        receiver: null | string = 'anna@example.test',
    ): QueueMessageInput => ({
        key: `test:${kind}`,
        kind,
        receiver,
        subject: { id: 'cus_1', type: 'customer' },
        values: valuesOf(kind),
    });

    function mails() {
        return shop.rows.filter(({ channel }) => channel === 'email');
    }

    beforeEach(() => {
        shop.mailsOfMonth.push(
            ...Array.from({ length: MAIL_MONTHS[MailMonth.All] }, () => ({
                kind: MessageKind.SignInLinkNew,
            })),
        );
    });

    it('is not queued, and the shop hears it once', async () => {
        const message = toPerson(MessageKind.StockAlertBack);
        expect(await run(message)).toBe('no_mail_room');
        expect(await run(message)).toBe('no_mail_room');
        expect(mails()).toEqual([]);
        expect(
            shop.rows.filter(({ kind }) => kind === 'mail_limit_reached'),
        ).toHaveLength(1);
    });

    it('goes later, when there is room again', async () => {
        const message = toPerson(MessageKind.StockAlertBack);
        await run(message);
        shop.mailsOfMonth.length = 0;
        await run(message);
        expect(mails()).toHaveLength(1);
    });

    it('keeps the answer of a mail that was queued before', async () => {
        const message = toPerson(MessageKind.StockAlertBack);
        const used = shop.mailsOfMonth.splice(0);
        const first = await run(message);
        shop.mailsOfMonth.push(...used);
        expect(await run(message)).toEqual(first);
    });

    it.each([CONFIRMED, toPerson(MessageKind.PasswordChanged)])(
        'goes all the same: $kind',
        async (message) => {
            await run(message);
            expect(mails()).toHaveLength(1);
        },
    );

    it('says that there is no address before it says anything else', async () => {
        const answer = await run(toPerson(MessageKind.StockAlertBack, null));
        expect(answer).toBe('no_address');
    });
});

describe('the language of a message', () => {
    const ofCustomer: QueueMessageInput = {
        key: 'account:password_changed:change_1',
        kind: MessageKind.PasswordChanged,
        subject: { id: 'cus_1', type: 'customer' },
        values: valuesOf('password_changed'),
    };

    function languageOfRow(): string {
        return openContent(shop.rows[0]?.values ?? '').language;
    }

    it('is that of the order', async () => {
        shop.languages.order = 'uk';
        await run(CONFIRMED);
        expect(languageOfRow()).toBe('uk');
    });

    it('stays that of the order when it goes by SMS', async () => {
        shop.languages.order = 'pl';
        await run(READY_SMS);
        expect(languageOfRow()).toBe('pl');
    });

    it.each([
        ['tr', 'tr'],
        ['ru', 'nl'],
        [null, 'nl'],
    ])('is that of the customer: %s', async (kept, language) => {
        shop.languages.customer = kept;
        await run(ofCustomer);
        expect(languageOfRow()).toBe(language);
    });

    it('outlives the account that is erased', async () => {
        shop.languages.request = 'uk';
        await run({
            key: 'account:privacy_erased:request_1',
            kind: MessageKind.PrivacyErased,
            receiver: 'anna@example.test',
            subject: { id: 'request_1', type: 'privacy_request' },
            values: valuesOf('privacy_erased'),
        });
        expect(languageOfRow()).toBe('uk');
    });

    it('is the one it is given before all others', async () => {
        shop.languages.customer = 'tr';
        await run({ ...ofCustomer, language: 'ar' });
        expect(languageOfRow()).toBe('ar');
    });

    it('is always Dutch for the shop', async () => {
        shop.languages.order = 'ar';
        await run({
            key: 'order:order_1:shop_order_new',
            kind: MessageKind.ShopOrderNew,
            language: 'ar',
            subject,
            values: valuesOf('shop_order_new'),
        });
        expect(languageOfRow()).toBe('nl');
    });
});
