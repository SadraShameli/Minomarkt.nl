import type { MedusaContainer } from '@medusajs/framework/types';
import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { personKeys } from '../../../src/lib/person-key.ts';
import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import { STAFF_MODULE } from '../../../src/modules/staff/index.ts';
import { SYSTEM_MODULE } from '../../../src/modules/system/index.ts';
import type { JobTurn } from '../../../src/modules/system/service.ts';
import {
    blockAddress,
    type MailReport,
} from '../../../src/workflows/messages/block-address.ts';
import type { MessageRow } from '../../../src/workflows/messages/message-row.ts';
import { sealContent } from '../../../src/workflows/messages/saved-content.ts';
import { makeRow } from './pretend-road.ts';
import {
    KEY,
    pretendEnvironment,
    pretendKey,
    pretendSettings,
} from './pretend-settings.ts';

interface Block {
    email_key: string;
    id: string;
    reason: string;
    released_by: string | null;
    time: Date;
    updated_at: Date;
}

const { raise, send, state } = vi.hoisted(() => ({
    raise: vi.fn<(options: { input: unknown }) => Promise<void>>(),
    send: vi.fn<(options: { input: unknown }) => Promise<void>>(),
    state: { settings: {} as Record<string, unknown> },
}));

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => pretendEnvironment,
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readKey: async () => pretendKey(),
    readSettings: async (group: string) => state.settings[group],
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlertAlone: () => ({ run: raise }),
}));
vi.mock('../../../src/workflows/messages/send-message.ts', () => ({
    sendMessage: () => ({ run: send }),
}));

const EMAIL = 'anna@example.test';
const AT = '2027-01-09T12:00:00.000000Z';
const { emailKey = '' } = personKeys({ email: EMAIL }, KEY);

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

let blocks: Block[];
let claimed: Map<string, 'complete' | 'failed' | 'running'>;
let refusals: object[];
let rows: MessageRow[];
let scope: MedusaContainer;

function report(
    event: string,
    data: Record<string, unknown> = {},
    more: Partial<MailReport> = {},
): MailReport {
    return {
        data: {
            recipient: EMAIL,
            tags: [
                { name: 'kind', value: 'order_ready' },
                { name: 'message', value: 'msg_1' },
            ],
            ...data,
        },
        event,
        id: 'report_1',
        sandbox: false,
        timestamp: AT,
        ...more,
    };
}

async function handle(input: MailReport): Promise<void> {
    await blockAddress(scope).run({ input });
}

function suppression(event: string, reason: string, value = EMAIL) {
    return report(event, { reason, type: 'email', value });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date(AT), toFake: ['Date'] });
    state.settings = pretendSettings();
    blocks = [];
    refusals = [];
    rows = [makeRow({ sent_at: new Date(AT), state: 'sent' })];
    claimed = new Map();
    scope = createMedusaContainer();
    scope.register(
        SYSTEM_MODULE,
        asValue({
            claimJobRun: async ({ turn }: JobTurn) => {
                const state = claimed.get(turn);
                if (state === 'running' || state === 'complete') {
                    return null;
                }
                claimed.set(turn, 'running');
                return turn;
            },
            listJobRuns: async ({ turn }: { turn: string }) => [
                { complete: claimed.get(turn) === 'complete' },
            ],
            listMessages: async (wanted: { id?: string; key?: string }) =>
                rows.filter(
                    ({ id, key }) => id === wanted.id || key === wanted.key,
                ),
            updateJobRuns: async (values: {
                complete?: boolean;
                id: string;
            }) => {
                claimed.set(
                    values.id,
                    values.complete ? 'complete' : 'failed',
                );
            },
            updateMessages: async ({ id, ...values }: Partial<MessageRow>) => {
                Object.assign(rows.find((row) => row.id === id) ?? {}, values);
            },
        }),
    );
    scope.register(
        PEOPLE_MODULE,
        asValue({
            createBlockedAddresses: async (values: Block) => {
                blocks.push({
                    ...values,
                    id: `blocked_${blocks.length + 1}`,
                    updated_at: new Date(),
                });
            },
            createMessageRefusals: async (values: object) => {
                refusals.push(values);
            },
            listBlockedAddresses: async (wanted: Partial<Block>) =>
                blocks.filter(
                    (block) =>
                        block.email_key === wanted.email_key &&
                        (wanted.released_by === undefined ||
                            block.released_by === wanted.released_by),
                ),
            listMessageRefusals: async () => refusals,
            updateBlockedAddresses: async (changes: Partial<Block>[]) => {
                for (const { id, ...values } of changes) {
                    Object.assign(
                        blocks.find((block) => block.id === id) ?? {},
                        values,
                        { updated_at: new Date() },
                    );
                }
            },
        }),
    );
    scope.register(
        STAFF_MODULE,
        asValue({
            listStaffMembers: async () => [
                { email: 'staff@example.test', id: 'staff_1' },
            ],
        }),
    );
});

describe('an address', () => {
    it.each([
        [report('message.hard_bounced'), 'does_not_exist'],
        [report('message.spam_complaint'), 'complaint'],
        [suppression('suppression.added', 'hard_bounce'), 'does_not_exist'],
        [suppression('suppression.added', 'spam_complaint'), 'complaint'],
    ])('is blocked after a report, case %#', async (input, reason) => {
        await handle(input);
        expect(blocks).toMatchObject([
            { email_key: emailKey, reason, released_by: null },
        ]);
        expect(JSON.stringify(blocks)).not.toContain(EMAIL);
    });

    it('is blocked once by the bounce and the suppression', async () => {
        await handle(report('message.hard_bounced'));
        await handle({
            ...suppression('suppression.added', 'hard_bounce'),
            id: 'report_2',
        });
        expect(blocks).toHaveLength(1);
    });

    it.each([
        ['a sandbox', { sandbox: true }],
        ['a test', { test: true }],
    ])('is not blocked by %s', async (_name, more) => {
        await handle(report('message.hard_bounced', {}, more));
        expect(blocks).toEqual([]);
    });

    it.each(['webhook.test', 'message.opened', 'message.invented'])(
        'is not touched by %s',
        async (event) => {
            await handle(report(event));
            expect(blocks).toEqual([]);
            expect(rows[0]?.state).toBe('sent');
        },
    );

    it('is free again when Lettermint removes it', async () => {
        await handle(report('message.hard_bounced'));
        await handle({
            ...suppression('suppression.removed', 'hard_bounce'),
            id: 'report_2',
        });
        expect(blocks[0]?.released_by).toBe('lettermint');
    });

    it('stays free when an older report comes late', async () => {
        await handle(report('message.hard_bounced'));
        vi.setSystemTime(new Date('2027-01-09T13:00:00.000Z'));
        await handle({
            ...suppression('suppression.removed', 'hard_bounce'),
            id: 'report_2',
            timestamp: '2027-01-09T13:00:00.000000Z',
        });
        await handle({ ...report('message.spam_complaint'), id: 'report_3' });
        expect(blocks).toHaveLength(1);
    });

    it('that unsubscribed gets no review request, but other mail', async () => {
        await handle(report('message.unsubscribed'));
        expect(refusals).toMatchObject([
            { email_key: emailKey, kind: 'review' },
        ]);
        expect(blocks).toEqual([]);
    });

    it.each([
        ['mailbox@example.test', 'mailbox'],
        ['Staff@example.test', 'staff_1'],
    ])('of the shop, %s, is told to staff', async (recipient, id) => {
        await handle(report('message.hard_bounced', { recipient }));
        expect(raise).toHaveBeenCalledExactlyOnceWith({
            input: expect.objectContaining({
                kind: 'message_failed',
                subject: { event: '2027-01-09', id, type: 'shop_receiver' },
            }),
        });
    });
});

describe('a message', () => {
    it.each(['message.failed', 'message.policy_rejected'])(
        'is shown as failed after %s, with one alert',
        async (event) => {
            rows[0] = makeRow({ state: 'sent', subject: 'request:request_1' });
            await handle(report(event, { recipient: null }));
            await handle(report(event, { recipient: null }));
            expect(rows[0]).toMatchObject({
                last_error: event,
                state: 'failed',
            });
            expect(raise).toHaveBeenCalledOnce();
        },
    );

    it('goes by SMS when Lettermint skipped its address', async () => {
        rows[0] = makeRow({
            key: 'order:order_1:order_confirmed',
            kind: 'order_confirmed',
            state: 'sent',
            values: sealContent({
                shop,
                sms: { phone: '+31612345678', values: {} },
                values: null,
            }),
        });
        await handle(report('message.suppressed', { reason: 'hard_bounce' }));
        expect(rows[0]).toMatchObject({
            channel: 'sms',
            kind: 'order_confirmed_sms',
            state: 'open',
        });
        expect(send).toHaveBeenCalledExactlyOnceWith({
            input: { messageId: 'msg_1' },
        });
        expect(blocks).toHaveLength(1);
    });

    it('without an SMS is never shown as sent when skipped', async () => {
        await handle(report('message.suppressed', { reason: 'manual' }));
        expect(rows[0]?.state).toBe('failed');
        expect(send).not.toHaveBeenCalled();
    });

    it('that is still being sent is asked for again', async () => {
        rows[0] = makeRow({ state: 'sending' });
        const early = report('message.hard_bounced');
        await expect(handle(early)).rejects.toBeDefined();
        expect(blocks).toEqual([]);
        rows[0] = makeRow({ state: 'sent' });
        await handle(early);
        expect(blocks).toHaveLength(1);
        expect(rows[0]?.state).toBe('failed');
    });
});

describe('the same report again', () => {
    it('is not confirmed while the first one is still busy', async () => {
        claimed.set('report_1', 'running');
        const again = report('message.hard_bounced');
        await expect(handle(again)).rejects.toBeDefined();
        claimed.set('report_1', 'failed');
        await handle(again);
        expect(blocks).toHaveLength(1);
    });
});
