import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../../src/lib/problem.ts';
import {
    askConfirmation,
    cancelConfirmation,
    useConfirmation,
} from '../../../../src/modules/staff/access/confirm.ts';
import type {
    NewLogRow,
    NewQuestion,
} from '../../../../src/modules/staff/service.ts';

const NOW = new Date('2027-01-09T12:00:00.000Z');

const OWNER: StaffPerson = {
    email: 'invented@example.test',
    id: 'staff_owner',
    name: 'Invented Owner',
    role: Role.Owner,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_owner',
};

const OTHER: StaffPerson = { ...OWNER, id: 'staff_other' };

const CANCEL = {
    action: StaffAction.OrderCancel,
    channel: Channel.Dashboard,
};

interface Row {
    action: string;
    code_hash: string;
    content: unknown;
    expires_at: Date;
    id: string;
    person: string;
    subject: string | null;
    used_at: Date | null;
}

let log: NewLogRow[];
let questions: Row[];
let scope: MedusaContainer;

function isOpen({ expires_at, used_at }: Row): boolean {
    return used_at === null && expires_at > new Date();
}

const staff = {
    addLogRow: async (row: NewLogRow) => {
        if (log.some(({ key }) => key === row.key)) {
            return false;
        }
        log.push(row);
        return true;
    },
    addQuestion: async (question: NewQuestion) => {
        for (const row of questions) {
            if (
                isOpen(row) &&
                row.person === question.person &&
                row.action === question.action &&
                row.subject === question.subject
            ) {
                row.expires_at = new Date();
            }
        }
        questions.push({
            action: question.action,
            code_hash: question.codeHash,
            content: structuredClone(question.content),
            expires_at: question.expiresAt,
            id: `conf_${questions.length + 1}`,
            person: question.person,
            subject: question.subject,
            used_at: null,
        });
    },
    listConfirmations: async ({ code_hash }: { code_hash: string }) =>
        questions.filter((row) => row.code_hash === code_hash),
    takeQuestion: async (wanted: {
        action: string | null;
        codeHash: string;
        person: string;
    }) => {
        const row = questions.find(
            (candidate) =>
                isOpen(candidate) &&
                candidate.code_hash === wanted.codeHash &&
                candidate.person === wanted.person &&
                candidate.action === (wanted.action ?? candidate.action),
        );
        if (!row) {
            return null;
        }
        row.used_at = new Date();
        return row;
    },
};

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    log = [];
    questions = [];
    scope = { resolve: () => staff } as unknown as MedusaContainer;
});

afterEach(() => {
    vi.useRealTimers();
});

async function problemOf(work: Promise<unknown>) {
    return readProblem(
        await work.then(
            () => null,
            (error: unknown) => error,
        ),
    );
}

async function ask(
    content: Readonly<Record<string, unknown>> = { orderId: 'order_1' },
    subject = '1042',
): Promise<string> {
    const problem = await problemOf(
        askConfirmation(
            scope,
            OWNER,
            StaffAction.OrderCancel,
            content,
            ['Bestelling 1042 wordt geannuleerd.'],
            { subject },
        ),
    );
    if (problem?.code !== ProblemCode.NeedsConfirmation) {
        throw new Error('No question was asked');
    }
    return problem.values.code;
}

describe('askConfirmation', () => {
    it('answers with the code, the end and the lines', async () => {
        const problem = await problemOf(
            askConfirmation(
                scope,
                OWNER,
                StaffAction.OrderCancelMany,
                { orders: ['order_1', 'order_2'] },
                ['2 bestellingen'],
                { orders: { count: 2, refundCents: 4150 }, subject: null },
            ),
        );
        expect(problem).toEqual({
            code: ProblemCode.NeedsConfirmation,
            values: {
                code: expect.stringMatching(/^[\w-]{22}$/),
                expiresAt: '2027-01-09T12:05:00.000Z',
                lines: ['2 bestellingen'],
                orders: { count: 2, refundCents: 4150 },
            },
        });
    });

    it('stores a hash, never the code', async () => {
        const code = await ask();
        expect(JSON.stringify(questions)).not.toContain(code);
    });
});

describe('useConfirmation', () => {
    it('gives what was asked, also after a change in between', async () => {
        const content = { orderId: 'order_1', refundCents: 1250 };
        const code = await ask(content);
        content.refundCents = 9999;
        expect(await useConfirmation(scope, OWNER, code, CANCEL)).toEqual({
            orderId: 'order_1',
            refundCents: 1250,
        });
        expect(log).toEqual([]);
    });

    it('works in another channel for the same person', async () => {
        const code = await ask();
        await expect(
            useConfirmation(scope, OWNER, code, {
                ...CANCEL,
                channel: Channel.Telegram,
            }),
        ).resolves.toEqual({ orderId: 'order_1' });
    });

    it('works once for two presses at the same moment', async () => {
        const code = await ask();
        const results = await Promise.allSettled([
            useConfirmation(scope, OWNER, code, CANCEL),
            useConfirmation(scope, OWNER, code, CANCEL),
        ]);
        const faults = results.flatMap((result) =>
            result.status === 'rejected' ? [readProblem(result.reason)] : [],
        );
        expect(faults).toEqual([
            { code: ProblemCode.ConfirmationUsed, values: {} },
        ]);
        expect(log).toEqual([
            expect.objectContaining({ result: 'refused', subject: '1042' }),
        ]);
    });

    it('refuses another person and keeps the question open', async () => {
        const code = await ask();
        const problem = await problemOf(
            useConfirmation(scope, OTHER, code, CANCEL),
        );
        expect(problem?.code).toBe(ProblemCode.NotAllowed);
        expect(log).toEqual([
            expect.objectContaining({
                person: 'staff_other',
                result: 'refused',
            }),
        ]);
        await expect(
            useConfirmation(scope, OWNER, code, CANCEL),
        ).resolves.toEqual({ orderId: 'order_1' });
    });

    it('refuses a code at the address of another action', async () => {
        const code = await ask();
        const problem = await problemOf(
            useConfirmation(scope, OWNER, code, {
                ...CANCEL,
                action: StaffAction.OrderRefund,
            }),
        );
        expect(problem?.code).toBe(ProblemCode.NotAllowed);
        expect(log[0]).toMatchObject({
            action: 'order.refund',
            result: 'refused',
        });
    });

    it('refuses an unknown code', async () => {
        const problem = await problemOf(
            useConfirmation(scope, OWNER, 'invented', CANCEL),
        );
        expect(problem?.code).toBe(ProblemCode.NotAllowed);
        expect(log).toHaveLength(1);
    });

    it('says that it expired after five minutes', async () => {
        const code = await ask();
        vi.advanceTimersByTime(5 * 60_000);
        const problem = await problemOf(
            useConfirmation(scope, OWNER, code, CANCEL),
        );
        expect(problem).toEqual({
            code: ProblemCode.NotPossibleNow,
            values: {
                at: '2027-01-09T12:05:00.000Z',
                person: null,
                state: 'expired',
            },
        });
        expect(log).toEqual([
            expect.objectContaining({ result: 'expired', subject: '1042' }),
        ]);
    });

    it('ends the older question of the same subject only', async () => {
        const older = await ask();
        const elsewhere = await ask({ orderId: 'order_2' }, '1043');
        const newer = await ask();
        const problem = await problemOf(
            useConfirmation(scope, OWNER, older, CANCEL),
        );
        expect(problem?.code).toBe(ProblemCode.NotPossibleNow);
        await expect(
            useConfirmation(scope, OWNER, newer, CANCEL),
        ).resolves.toEqual({ orderId: 'order_1' });
        await expect(
            useConfirmation(scope, OWNER, elsewhere, CANCEL),
        ).resolves.toEqual({ orderId: 'order_2' });
    });

    it('looks at the role again', async () => {
        const problem = await problemOf(
            askConfirmation(
                scope,
                OWNER,
                StaffAction.PointsCorrect,
                { points: 50 },
                [],
                { subject: 'cus_invented' },
            ),
        );
        const code =
            problem?.code === ProblemCode.NeedsConfirmation
                ? problem.values.code
                : '';
        const refused = await problemOf(
            useConfirmation(scope, { ...OWNER, role: Role.Staff }, code, {
                action: StaffAction.PointsCorrect,
                channel: Channel.Telegram,
            }),
        );
        expect(refused?.code).toBe(ProblemCode.NotAllowed);
        expect(questions[0]?.used_at).toBeNull();
        expect(log[0]).toMatchObject({
            channel: 'telegram',
            result: 'refused',
        });
    });
});

describe('cancelConfirmation', () => {
    it('ends the code and writes it down', async () => {
        const code = await ask();
        await cancelConfirmation(scope, OWNER, code, Channel.Dashboard);
        expect(log).toEqual([
            expect.objectContaining({
                action: 'order.cancel',
                result: 'cancelled',
                subject: '1042',
            }),
        ]);
        const problem = await problemOf(
            useConfirmation(scope, OWNER, code, CANCEL),
        );
        expect(problem?.code).toBe(ProblemCode.ConfirmationUsed);
    });

    it('leaves the question of another person open', async () => {
        const code = await ask();
        const problem = await problemOf(
            cancelConfirmation(scope, OTHER, code, Channel.Dashboard),
        );
        expect(problem?.code).toBe(ProblemCode.NotAllowed);
        await expect(
            useConfirmation(scope, OWNER, code, CANCEL),
        ).resolves.toEqual({ orderId: 'order_1' });
    });
});
