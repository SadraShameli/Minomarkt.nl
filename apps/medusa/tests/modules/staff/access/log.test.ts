import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { BotKey, botKeyName } from '@minomarkt/shared/settings/telegram';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    actorOf,
    type LogEntry,
    logView,
    writeLog,
    writeRefused,
} from '~/modules/staff/access/log';
import { LOG_DETAILS, LoggedAction } from '~/modules/staff/access/log-details';
import type { NewLogRow } from '~/modules/staff/service';

const NOW = new Date('2027-01-09T12:09:00.000Z');

const PERSON = actorOf({
    id: 'staff_invented',
    name: 'Invented Person',
    role: Role.Staff,
});

const STEP: LogEntry = {
    action: LoggedAction.OrderStep,
    channel: Channel.Dashboard,
    details: { from: 'preparing', to: 'ready' },
    key: 'invented-key',
    person: PERSON,
    result: ActionResult.Done,
    subject: '1042',
};

let rows: NewLogRow[];
let scope: MedusaContainer;

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    rows = [];
    const staff = {
        addLogRow: async (row: NewLogRow) => {
            if (rows.some(({ key }) => key === row.key)) {
                return false;
            }
            rows.push(row);
            return true;
        },
        listActionLogs: async (wanted: {
            key?: string[];
            person?: string;
            subject?: string;
            time?: { $gt: Date };
        }) =>
            rows
                .filter(
                    ({ key, person, subject, time }) =>
                        (!wanted.key || wanted.key.includes(key)) &&
                        (!wanted.person || person === wanted.person) &&
                        (!wanted.subject || subject === wanted.subject) &&
                        (!wanted.time || time > wanted.time.$gt),
                )
                .toReversed(),
    };
    scope = { resolve: () => staff } as unknown as MedusaContainer;
});

afterEach(() => {
    vi.useRealTimers();
});

describe('writeLog', () => {
    it('writes who did what, without the name', async () => {
        expect(await writeLog(scope, STEP)).toBe(true);
        expect(rows).toEqual([
            {
                action: 'order.step',
                channel: 'dashboard',
                details: { from: 'preparing', to: 'ready' },
                key: matching(expect.stringMatching(/^[0-9a-f]{64}$/)),
                person: 'staff_invented',
                result: 'done',
                role: 'staff',
                subject: '1042',
                time: NOW,
            },
        ]);
        expect(JSON.stringify(rows)).not.toContain('Invented Person');
    });

    it('writes one row for a repeated action', async () => {
        await writeLog(scope, STEP);
        expect(await writeLog(scope, STEP)).toBe(false);
        expect(rows).toHaveLength(1);
    });

    it('writes the second try after a failed one', async () => {
        await writeLog(scope, { ...STEP, result: ActionResult.Failed });
        await writeLog(scope, STEP);
        await writeLog(scope, STEP);
        expect(rows.map(({ result }) => result)).toEqual(['failed', 'done']);
    });

    it('writes done again after an action that was undone', async () => {
        await writeLog(scope, STEP);
        vi.advanceTimersByTime(1000);
        await writeLog(scope, { ...STEP, result: ActionResult.Failed });
        vi.advanceTimersByTime(1000);
        expect(await writeLog(scope, STEP)).toBe(true);
        expect(await writeLog(scope, STEP)).toBe(false);
        expect(rows.map(({ result }) => result)).toEqual([
            'done',
            'failed',
            'done',
        ]);
    });

    it('takes the names of changed keys of a bot', async () => {
        const field = botKeyName('kitchen-1', BotKey.Token);
        await writeLog(scope, {
            ...STEP,
            action: LoggedAction.SettingsChange,
            details: { fields: [field], group: 'telegram' },
            subject: null,
        });
        expect(rows[0]?.details).toEqual({
            fields: ['kitchen-1:token'],
            group: 'telegram',
        });
    });

    it('keeps orders with one key of the same confirmation apart', async () => {
        await writeLog(scope, STEP);
        await writeLog(scope, { ...STEP, subject: '1043' });
        expect(rows).toHaveLength(2);
    });

    it.each(Object.values(ActionResult))(
        'can write the result %s',
        async (result) => {
            await writeLog(scope, { ...STEP, result });
            expect(rows[0]?.result).toBe(result);
        },
    );

    it('writes nothing for what a customer does on the site', async () => {
        await writeLog(scope, {
            ...STEP,
            channel: Channel.Site,
            person: { customerId: 'cus_invented', kind: ActorKind.Customer },
        });
        expect(rows).toEqual([]);
    });

    it.each([
        ['an email address in a field', { from: 'invented@example.test' }],
        ['a field that the action has not', { email: 'invented@example.test' }],
        ['a note', { note: 'Invented Person called' }],
    ])('refuses %s', async (_name, details) => {
        const entry = { ...STEP, details } as unknown as LogEntry;
        await expect(writeLog(scope, entry)).rejects.toThrow();
        expect(rows).toEqual([]);
    });

    it.each([
        'invented@example.test',
        '+31612345678',
        '0612345678',
        '06-12345678',
        'Invented Person',
    ])('refuses the subject %s', async (subject) => {
        await expect(writeLog(scope, { ...STEP, subject })).rejects.toThrow();
        expect(rows).toEqual([]);
    });

    it.each(['1042', 'cus_invented', '2027-01-09', null])(
        'accepts the subject %s',
        async (subject) => {
            await writeLog(scope, { ...STEP, subject });
            expect(rows[0]?.subject).toBe(subject);
        },
    );

    it('has a schema for every action that takes no unknown field', () => {
        for (const action of Object.values(LoggedAction)) {
            const schema = LOG_DETAILS[action];
            expect(schema.safeParse({}).success, action).toBe(true);
            expect(
                schema.safeParse({ email: 'invented@example.test' }).success,
                action,
            ).toBe(false);
        }
    });
});

describe('writeRefused', () => {
    it('writes a row for every try and hides numbers in an address', async () => {
        const refused = {
            action: LoggedAction.AddressOpen,
            channel: Channel.Dashboard,
            details: {
                address: '/admin/customers/invented@example.test',
                method: 'GET',
            },
            subject: null,
        } as const;
        await writeRefused(scope, PERSON, refused);
        await writeRefused(scope, PERSON, refused);
        expect(rows).toHaveLength(2);
        expect(rows[0]).toMatchObject({
            details: { address: '/admin/customers/:id', method: 'GET' },
            result: 'refused',
        });
    });

    it('writes a stranger without a person', async () => {
        await writeRefused(
            scope,
            { kind: ActorKind.Guest },
            {
                action: LoggedAction.ChatMessage,
                channel: Channel.Telegram,
                details: { isPrivate: false, reason: 'not_linked' },
                subject: null,
            },
        );
        expect(rows[0]).toMatchObject({ person: null, role: null });
    });
});

describe('logView', () => {
    const view = {
        channel: Channel.Dashboard,
        person: PERSON,
        screen: 'order',
        subject: '1042',
    };

    it('writes one row per person and subject in ten minutes', async () => {
        await logView(scope, view);
        await logView(scope, view);
        vi.advanceTimersByTime(5 * 60_000);
        await logView(scope, view);
        expect(rows).toHaveLength(1);
        vi.advanceTimersByTime(5 * 60_000);
        await logView(scope, view);
        expect(rows).toHaveLength(2);
    });

    it('writes one row for two reads at the same moment', async () => {
        await Promise.all([logView(scope, view), logView(scope, view)]);
        expect(rows).toHaveLength(1);
    });

    it('keeps persons and subjects apart', async () => {
        await logView(scope, view);
        await logView(scope, { ...view, subject: '1043' });
        await logView(scope, {
            ...view,
            person: { ...PERSON, staffId: 'staff_other' },
        });
        expect(rows).toHaveLength(3);
    });
});
