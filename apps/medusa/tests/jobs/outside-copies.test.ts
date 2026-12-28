import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { pretendClaims } from '@minomarkt/medusa/tests/lib/pretend-claims';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import outsideCopies, { sendOutsideCopies } from '~/jobs/outside-copies';
import {
    defineOutsideCopy,
    noteFailed,
    type OutsideSender,
} from '~/lib/outside-copy';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { JobTurn, WaitingCopies } from '~/modules/system/service';

interface Row {
    attempts: number;
    error: string | null;
    failing_since: Date | null;
    fingerprint: string | null;
    id: string;
    next_attempt_at: Date | null;
    sent_at: Date | null;
    service: string;
    subject: string;
}

const { loadFolder } = vi.hoisted(() => ({
    loadFolder: vi.fn<() => Promise<unknown[]>>(),
}));

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: vi.fn(),
}));
vi.mock('~/lib/load-folder', () => ({ loadFolder }));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ({ jobsStopped: false }),
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: vi.fn(),
}));

const NOW = new Date('2027-01-09T12:00:00.000Z');
const { Brevo, Merchant } = OutsideCopyService;
const logger = { error: vi.fn() };
const locking = {
    execute: <Result>(_key: string, work: () => Promise<Result>) => work(),
};

let rows: Row[];
let scope: MedusaContainer;

function minutesLater(minutes: number): Date {
    return new Date(NOW.getTime() + minutes * 60_000);
}

function addRow(values: Partial<Row> & Pick<Row, 'service' | 'subject'>) {
    rows.push({
        attempts: 0,
        error: null,
        failing_since: null,
        fingerprint: null,
        id: `outcopy_${rows.length + 1}`,
        next_attempt_at: null,
        sent_at: null,
        ...values,
    });
}

function makeSystem() {
    const turns = new Set<string>();
    return {
        ...pretendClaims(rows, async (copy) => addRow(copy)),
        addOutsideCopies: async (wanted: WaitingCopies) => {
            const { nextAttemptAt, service, subjects } = wanted;
            const missing = subjects.filter((subject) =>
                rows.every(
                    (row) => row.service !== service || row.subject !== subject,
                ),
            );
            for (const subject of missing) {
                addRow({ next_attempt_at: nextAttemptAt, service, subject });
            }
            return missing.length;
        },
        claimJobRun: async ({ turn }: JobTurn) => {
            if (turns.has(turn)) {
                return null;
            }
            turns.add(turn);
            return 'jobrun_1';
        },
        createOutsideCopies: async (values: Row) => addRow(values),
        listOutsideCopies: async (wanted: {
            $or?: [{ next_attempt_at: { $lte: Date } }, object];
            service: string;
            subject?: string;
        }) =>
            rows.filter(
                ({ next_attempt_at, service, subject }) =>
                    service === wanted.service &&
                    (wanted.subject === undefined ||
                        subject === wanted.subject) &&
                    (wanted.$or === undefined ||
                        (next_attempt_at !== null &&
                            next_attempt_at <=
                                wanted.$or[0].next_attempt_at.$lte)),
            ),
        updateJobRuns: vi.fn(),
        updateOutsideCopies: async ({ id, ...values }: Partial<Row>) => {
            Object.assign(rows.find((row) => row.id === id) ?? {}, values);
        },
    };
}

function makeSender(values: Partial<OutsideSender> = {}): OutsideSender {
    return defineOutsideCopy({
        maximumAge: null,
        send: vi.fn(async () => ({ fingerprint: 'new' })),
        service: Merchant,
        waits: [{ minutes: 5 }, { minutes: 10 }],
        ...values,
    });
}

async function refuse(): Promise<never> {
    throw new Error('invented fault');
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    logger.error.mockReset();
    rows = [];
    const services = new Map<string, unknown>([
        [SYSTEM_MODULE, makeSystem()],
        [Modules.LOCKING, locking],
    ]);
    scope = {
        resolve: (name: string) => services.get(name) ?? logger,
    } as unknown as MedusaContainer;
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the job for outside services', () => {
    it('has nothing to do without any file', async () => {
        loadFolder.mockResolvedValue([]);
        expect(await sendOutsideCopies(scope)).toEqual({});
    });

    it('fails loud for a file without a sender', async () => {
        loadFolder.mockResolvedValue([undefined]);
        await expect(sendOutsideCopies(scope)).rejects.toThrow('no sender');
    });

    it('sends a copy when its waiting time is over', async () => {
        const sender = makeSender();
        loadFolder.mockResolvedValue([sender]);
        await noteFailed(scope, sender, 'dish_1', new Error('no answer'));
        vi.setSystemTime(minutesLater(4));
        await sendOutsideCopies(scope);
        expect(sender.send).not.toHaveBeenCalled();
        vi.setSystemTime(minutesLater(5));
        expect(await sendOutsideCopies(scope)).toMatchObject({
            merchant: { closed: 0, done: 1, missing: 0, waiting: 0 },
        });
        await sendOutsideCopies(scope);
        expect(sender.send).toHaveBeenCalledOnce();
        expect(rows[0]).toMatchObject({ error: null, fingerprint: 'new' });
    });

    it('closes a copy past its greatest age with its error', async () => {
        const whenClosed = vi.fn();
        const sender = makeSender({
            maximumAge: { hours: 72 },
            send: refuse,
            whenClosed,
        });
        loadFolder.mockResolvedValue([sender]);
        await noteFailed(scope, sender, 'order_1', new Error('no answer'));
        vi.setSystemTime(minutesLater(72 * 60));
        expect(await sendOutsideCopies(scope)).toMatchObject({
            merchant: { closed: 1 },
        });
        expect(rows[0]).toMatchObject({
            error: 'Error',
            next_attempt_at: null,
        });
        expect(whenClosed).toHaveBeenCalledOnce();
    });

    it('makes one row for a subject that is named twice', async () => {
        const findMissing = vi.fn(async () => ['order_1', 'order_1']);
        const sender = makeSender({ findMissing });
        loadFolder.mockResolvedValue([sender]);
        expect(await sendOutsideCopies(scope)).toMatchObject({
            merchant: { missing: 1 },
        });
        expect(findMissing).toHaveBeenCalledWith(
            new Date('2027-01-06T12:00:00.000Z'),
            scope,
        );
        expect(rows).toHaveLength(1);
        expect(sender.send).not.toHaveBeenCalled();
        vi.setSystemTime(minutesLater(5));
        await sendOutsideCopies(scope);
        await sendOutsideCopies(scope);
        expect(sender.send).toHaveBeenCalledExactlyOnceWith(scope, 'order_1');
    });

    it('serves the others when one service fails', async () => {
        const good = makeSender({ service: Brevo });
        const broken = makeSender({ findMissing: refuse });
        loadFolder.mockResolvedValue([broken, good]);
        for (const service of [Brevo, Merchant]) {
            addRow({ next_attempt_at: NOW, service, subject: 'subject_1' });
        }
        await expect(sendOutsideCopies(scope)).rejects.toThrow(
            'Not every part',
        );
        expect(good.send).toHaveBeenCalledOnce();
        expect(broken.send).toHaveBeenCalledOnce();
        expect(logger.error).toHaveBeenCalledOnce();
    });

    it('sends the next copy when closing one fails', async () => {
        const send = vi
            .fn<OutsideSender['send']>()
            .mockRejectedValueOnce(new Error('invented fault'))
            .mockResolvedValue({ fingerprint: 'new' });
        const sender = makeSender({
            maximumAge: { minutes: 1 },
            send,
            whenClosed: refuse,
        });
        loadFolder.mockResolvedValue([sender]);
        for (const subject of ['subject_1', 'subject_2']) {
            addRow({ next_attempt_at: NOW, service: Merchant, subject });
        }
        await expect(sendOutsideCopies(scope)).rejects.toBeDefined();
        expect(send).toHaveBeenCalledTimes(2);
        expect(rows[1]).toMatchObject({ fingerprint: 'new' });
    });

    it.each([
        ['together', false, 2],
        ['one by one when both need the same', true, 1],
    ])('sends its copies %s', async (_, oneByOne, underWay) => {
        const answer = Promise.withResolvers<null>();
        const send = vi.fn(async () => {
            await answer.promise;
            return { fingerprint: 'new' };
        });
        const sender = makeSender({ send, ...(oneByOne && { oneByOne }) });
        loadFolder.mockResolvedValue([sender]);
        for (const subject of ['subject_1', 'subject_2']) {
            addRow({ next_attempt_at: NOW, service: Merchant, subject });
        }
        const sending = sendOutsideCopies(scope);
        await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(underWay));
        answer.resolve(null);
        await sending;
        expect(send).toHaveBeenCalledTimes(2);
    });

    it('sends once with two workers', async () => {
        const sender = makeSender();
        loadFolder.mockResolvedValue([sender]);
        addRow({
            next_attempt_at: NOW,
            service: Merchant,
            subject: 'subject_1',
        });
        await Promise.all([outsideCopies(scope), outsideCopies(scope)]);
        expect(sender.send).toHaveBeenCalledOnce();
    });
});
