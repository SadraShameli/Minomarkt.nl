import type { MedusaContainer } from '@medusajs/framework/types';
import { captureRepeated } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    defineOutsideCopy,
    fingerprintOf,
    isSent,
    noteFailed,
    noteSent,
    readOutsideCopy,
    sendOutsideCopy,
    SendResult,
} from '~/lib/outside-copy';
import { throwProblem } from '~/lib/problem';
import { SYSTEM_MODULE } from '~/modules/system/index';

import { pretendClaims } from './pretend-claims';

vi.mock('@minomarkt/observability/logger', () => ({
    captureRepeated: vi.fn(),
}));

type Row = Record<string, unknown>;

const NOW = new Date('2027-01-09T12:00:00.000Z');
const FAULT = new Error('no answer');
const copy = { service: OutsideCopyService.Merchant, subject: 'dish_1' };

function minutesLater(minutes: number): Date {
    return new Date(NOW.getTime() + minutes * 60_000);
}

function makeScope(changes: Row = {}): MedusaContainer {
    const rows: Row[] = [];
    const create = async (values: Row) => {
        rows.push({
            id: `outcopy_${rows.length + 1}`,
            fingerprint: null,
            sent_at: null,
            attempts: 0,
            next_attempt_at: null,
            failing_since: null,
            error: null,
            ...values,
        });
    };
    const system = {
        ...pretendClaims(rows, create),
        listOutsideCopies: async (wanted: Row) =>
            rows.filter(
                (row) =>
                    row.service === wanted.service &&
                    row.subject === wanted.subject,
            ),
        createOutsideCopies: create,
        updateOutsideCopies: async ({ id, ...values }: Row) => {
            const row = rows.find((candidate) => candidate.id === id);
            Object.assign(row ?? {}, values);
        },
        ...changes,
    };
    const logger = { error: vi.fn() };
    return {
        resolve: (name: string) => (name === SYSTEM_MODULE ? system : logger),
    } as unknown as MedusaContainer;
}

function makeSender(
    values: Partial<Parameters<typeof defineOutsideCopy>[0]> = {},
) {
    return defineOutsideCopy({
        service: copy.service,
        send: async () => ({ fingerprint: 'new' }),
        waits: [{ minutes: 5 }, { minutes: 10 }],
        maximumAge: null,
        ...values,
    });
}

beforeEach(() => {
    vi.mocked(captureRepeated).mockClear();
    vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the fingerprint', () => {
    it('is equal for equal content and differs for other content', () => {
        const first = fingerprintOf({ priceCents: 950 });
        expect(fingerprintOf({ priceCents: 950 })).toBe(first);
        expect(fingerprintOf({ priceCents: 975 })).not.toBe(first);
    });

    it('lets a listener that starts twice send once', async () => {
        const scope = makeScope();
        const call = vi.fn();
        const sender = makeSender({
            send: async (_scope, subject) => {
                const fingerprint = fingerprintOf({ priceCents: 950 });
                const entry = { service: copy.service, subject, fingerprint };
                if (await isSent(scope, entry)) {
                    return null;
                }
                await call();
                return { fingerprint };
            },
        });
        await sendOutsideCopy(scope, sender, copy.subject);
        await sendOutsideCopy(scope, sender, copy.subject);
        expect(call).toHaveBeenCalledOnce();
    });

    it('sends old content again after newer content failed', async () => {
        const scope = makeScope();
        await noteSent(scope, { ...copy, fingerprint: 'old' });
        await noteFailed(scope, makeSender(), copy.subject, FAULT);
        expect(await isSent(scope, { ...copy, fingerprint: 'new' })).toBe(
            false,
        );
        expect(await isSent(scope, { ...copy, fingerprint: 'old' })).toBe(
            false,
        );
    });

    it('counts no longer when it is time to send again', async () => {
        const scope = makeScope();
        const entry = { ...copy, fingerprint: 'same' };
        await noteSent(scope, { ...entry, againAt: minutesLater(10) });
        expect(await isSent(scope, entry)).toBe(true);
        vi.setSystemTime(minutesLater(10));
        expect(await isSent(scope, entry)).toBe(false);
    });
});

describe('noting', () => {
    it('keeps the moment that a round began', async () => {
        const scope = makeScope();
        const sentAt = minutesLater(-3);
        await noteSent(scope, { ...copy, fingerprint: null, sentAt });
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            sent_at: sentAt,
            next_attempt_at: null,
        });
    });

    it('waits longer each time and repeats the last wait', async () => {
        const scope = makeScope();
        for (const minutes of [5, 10, 10]) {
            await noteFailed(scope, makeSender(), copy.subject, FAULT);
            expect(await readOutsideCopy(scope, copy)).toMatchObject({
                next_attempt_at: minutesLater(minutes),
            });
        }
    });

    it('starts from zero after a success', async () => {
        const scope = makeScope();
        await noteFailed(scope, makeSender(), copy.subject, FAULT);
        await noteSent(scope, { ...copy, fingerprint: 'new' });
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            attempts: 0,
            error: null,
            failing_since: null,
            next_attempt_at: null,
        });
    });

    it('keeps no text of the service in the error', async () => {
        const scope = makeScope();
        const error = Object.assign(new TypeError('anna@example.test'), {
            status: 503,
        });
        await noteFailed(scope, makeSender(), copy.subject, error);
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            error: 'TypeError 503',
        });
    });
});

describe('sending', () => {
    it('closes a waiting copy when it succeeds', async () => {
        const scope = makeScope();
        await noteFailed(scope, makeSender(), copy.subject, FAULT);
        const result = await sendOutsideCopy(scope, makeSender(), copy.subject);
        expect(result).toBe(SendResult.Done);
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            fingerprint: 'new',
            attempts: 0,
            error: null,
            next_attempt_at: null,
        });
    });

    it('leaves nothing of a copy that never had to be sent', async () => {
        const scope = makeScope();
        await noteFailed(scope, makeSender(), copy.subject, FAULT);
        const nothing = makeSender({ send: async () => null });
        await sendOutsideCopy(scope, nothing, copy.subject);
        expect(await readOutsideCopy(scope, copy)).toBeNull();
    });

    it('stops asking when there is nothing to send', async () => {
        const scope = makeScope();
        await noteSent(scope, { ...copy, fingerprint: 'old' });
        await noteFailed(scope, makeSender(), copy.subject, FAULT);
        const nothing = makeSender({ send: async () => null });
        await sendOutsideCopy(scope, nothing, copy.subject);
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            error: null,
            failing_since: null,
            next_attempt_at: null,
        });
    });

    it('keeps the moment of the next round of an equal copy', async () => {
        const scope = makeScope();
        const againAt = minutesLater(60);
        await noteSent(scope, { ...copy, fingerprint: 'same', againAt });
        const nothing = makeSender({ send: async () => null });
        await sendOutsideCopy(scope, nothing, copy.subject);
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            next_attempt_at: againAt,
        });
    });

    it('never calls a sent copy failed when noting fails', async () => {
        const updateOutsideCopies = vi.fn(async () => {
            throw new Error('invented database fault');
        });
        const scope = makeScope({ updateOutsideCopies });
        await expect(
            sendOutsideCopy(scope, makeSender(), copy.subject),
        ).rejects.toThrow('invented database fault');
        expect(updateOutsideCopies).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ fingerprint: 'new', error: null }),
        );
    });
});

describe('a report', () => {
    it('goes out at the first failure and at the last', async () => {
        const scope = makeScope();
        const sender = makeSender({ maximumAge: { minutes: 15 } });
        const fail = () => noteFailed(scope, sender, copy.subject, FAULT);
        await fail();
        await fail();
        expect(captureRepeated).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ cause: FAULT }),
            { fields: { subject: copy.subject }, tag: 'outside-copies' },
        );
        vi.setSystemTime(minutesLater(60));
        expect(await fail()).toBe(SendResult.Closed);
        expect(captureRepeated).toHaveBeenCalledTimes(2);
    });

    it('is not made of a refusal of our own', async () => {
        const scope = makeScope();
        const sender = makeSender({
            send: async () => throwProblem(ProblemCode.Busy, {}),
        });
        expect(await sendOutsideCopy(scope, sender, copy.subject)).toBe(
            SendResult.Waiting,
        );
        expect(captureRepeated).not.toHaveBeenCalled();
    });
});

describe('two events at the same moment', () => {
    it('send one after the other, and equal content once', async () => {
        const scope = makeScope();
        const call = vi.fn();
        let underway = 0;
        const sender = makeSender({
            send: async (_scope, subject) => {
                underway += 1;
                expect(underway).toBe(1);
                const entry = { ...copy, subject, fingerprint: 'same' };
                const isDone = await isSent(scope, entry);
                if (!isDone) {
                    await call();
                }
                underway -= 1;
                return isDone ? null : { fingerprint: 'same' };
            },
        });
        const send = () => sendOutsideCopy(scope, sender, copy.subject);
        expect(await Promise.all([send(), send()])).toEqual([
            SendResult.Done,
            SendResult.Waiting,
        ]);
        expect(call).toHaveBeenCalledOnce();
    });

    it('never lose what changed while the first was sending', async () => {
        const scope = makeScope();
        const sent: string[] = [];
        let content = 'old';
        const sender = makeSender({
            send: async () => {
                const fingerprint = content;
                if (fingerprint === 'old') {
                    content = 'new';
                    await sendOutsideCopy(scope, sender, copy.subject);
                }
                sent.push(fingerprint);
                return { fingerprint };
            },
        });
        await sendOutsideCopy(scope, sender, copy.subject);
        expect(sent).toEqual(['old', 'new']);
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            fingerprint: 'new',
        });
    });

    it('leave no trace when there is nothing to send', async () => {
        const scope = makeScope();
        const seen: unknown[] = [];
        const sender = makeSender({
            send: async () => {
                seen.push(await readOutsideCopy(scope, copy));
                return null;
            },
        });
        await sendOutsideCopy(scope, sender, copy.subject);
        seen.push(await readOutsideCopy(scope, copy));
        expect(seen).toEqual([null, null]);
    });

    it('are free again after a fault in noting', async () => {
        const scope = makeScope();
        const broken = makeSender({
            maximumAge: { minutes: 1 },
            send: async () => {
                throw new Error('invented fault');
            },
            whenClosed: async () => {
                throw new Error('invented fault');
            },
        });
        const send = (sender = broken) =>
            sendOutsideCopy(scope, sender, copy.subject);
        await expect(send()).rejects.toBeDefined();
        expect(await send(makeSender())).toBe(SendResult.Done);
    });
});

describe('the greatest age', () => {
    it('closes the copy once and starts again for new work', async () => {
        const scope = makeScope();
        const whenClosed = vi.fn();
        const sender = makeSender({
            send: async () => {
                throw new Error('invented fault');
            },
            maximumAge: { minutes: 15 },
            whenClosed,
        });
        const send = () => sendOutsideCopy(scope, sender, copy.subject);
        expect(await send()).toBe(SendResult.Waiting);
        vi.setSystemTime(minutesLater(5));
        expect(await send()).toBe(SendResult.Waiting);
        vi.setSystemTime(minutesLater(15));
        expect(whenClosed).not.toHaveBeenCalled();
        expect(await send()).toBe(SendResult.Closed);
        expect(whenClosed).toHaveBeenCalledExactlyOnceWith(scope, copy.subject);
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            error: 'Error',
            failing_since: NOW,
            next_attempt_at: null,
        });
        expect(await send()).toBe(SendResult.Waiting);
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            attempts: 1,
            failing_since: minutesLater(15),
        });
    });

    it('counts real time, not the number of tries', async () => {
        const scope = makeScope();
        const sender = makeSender({ maximumAge: { minutes: 15 } });
        const fail = () => noteFailed(scope, sender, copy.subject, FAULT);
        for (let attempt = 1; attempt <= 5; attempt += 1) {
            expect(await fail()).toBe(SendResult.Waiting);
        }
        vi.setSystemTime(minutesLater(60));
        expect(await fail()).toBe(SendResult.Closed);
    });

    it('stays open when the closing work fails', async () => {
        const scope = makeScope();
        const sender = makeSender({
            maximumAge: { minutes: 1 },
            whenClosed: async () => {
                throw new Error('invented fault');
            },
        });
        const waiting = makeSender();
        await noteFailed(scope, waiting, copy.subject, FAULT);
        await expect(
            noteFailed(scope, sender, copy.subject, FAULT),
        ).rejects.toThrow('invented fault');
        expect(await readOutsideCopy(scope, copy)).toMatchObject({
            next_attempt_at: minutesLater(5),
        });
    });
});

describe('a copy that is late', () => {
    const HOUR = 60;
    const DAY = 24 * HOUR;

    function failingSender(tell: () => Promise<void>) {
        return makeSender({
            late: { after: { days: 1 }, tell },
            maximumAge: { days: 7 },
            send: async () => {
                throw new Error('invented fault');
            },
            waits: [{ hours: 1 }],
        });
    }

    it('is told once and still tried until it is given up', async () => {
        const scope = makeScope();
        const tell = vi.fn();
        const sender = failingSender(tell);
        const results: SendResult[] = [];
        for (let hour = 0; hour <= 7 * 24; hour += 1) {
            vi.setSystemTime(minutesLater(hour * HOUR));
            results.push(await sendOutsideCopy(scope, sender, copy.subject));
            expect(tell).toHaveBeenCalledTimes(hour < 24 ? 0 : 1);
        }
        expect(tell).toHaveBeenCalledWith(scope, copy.subject);
        expect(results.slice(0, -1)).not.toContain(SendResult.Closed);
        expect(results.at(-1)).toBe(SendResult.Closed);
    });

    it('is told again when the telling failed', async () => {
        const scope = makeScope();
        const tell = vi.fn().mockRejectedValueOnce(new Error('invented fault'));
        const sender = failingSender(tell);
        const send = () => sendOutsideCopy(scope, sender, copy.subject);
        await send();
        vi.setSystemTime(minutesLater(DAY));
        await expect(send()).rejects.toThrow('invented fault');
        expect(await send()).toBe(SendResult.Waiting);
        expect(tell).toHaveBeenCalledTimes(2);
    });
});
