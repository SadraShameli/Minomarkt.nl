import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { askOrRun, type Confirmed } from '~/modules/staff/access/ask-or-run';

const calls = vi.hoisted(() => ({
    askConfirmation: vi.fn(),
    useConfirmation: vi.fn(),
    writeLog: vi.fn(),
    writeRefused: vi.fn(),
}));

vi.mock('~/modules/staff/access/confirm', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('~/modules/staff/access/log', () => ({
    actorOf: ({ id }: { id: string }) => ({ staffId: id }),
    writeLog: calls.writeLog,
    writeRefused: calls.writeRefused,
}));

const PERSON: StaffPerson = {
    email: 'owner@example.test',
    id: 'staff_1',
    name: 'Invented Owner',
    role: Role.Owner,
    secondStepDone: true,
    telegramNumbers: [],
    userId: 'user_1',
};
const ACT = { channel: Channel.Dashboard, person: PERSON };
const CODE = { confirmation: 'invented-code' };
const scope = {} as MedusaContainer;
const run = vi.fn(async (_content: unknown, _key: string) => 'did it');

function start(body: Confirmed | { points: number }, isDone = false) {
    return askOrRun(scope, ACT, body, {
        action: StaffAction.PointsCorrect,
        ask: async ({ points }) =>
            isDone
                ? { done: 'done before' }
                : {
                      content: { customerId: 'cus_1', points },
                      lines: [`${points} points`],
                  },
        content: z.object({
            customerId: z.literal('cus_1'),
            points: z.int(),
        }),
        run,
        subject: 'cus_1',
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    calls.askConfirmation.mockImplementation(async () =>
        throwProblem(ProblemCode.NeedsConfirmation, {
            code: 'invented-code',
            expiresAt: '2027-01-09T12:05:00.000Z',
            lines: [],
            orders: null,
        }),
    );
});

describe('an action that is asked first', () => {
    it('does nothing before the confirmation, and logs no refusal', async () => {
        await expect(start({ points: 5 })).rejects.toMatchObject({
            code: 'shop:needs_confirmation',
        });
        expect(calls.askConfirmation).toHaveBeenCalledExactlyOnceWith(
            scope,
            PERSON,
            StaffAction.PointsCorrect,
            { customerId: 'cus_1', points: 5 },
            ['5 points'],
            { subject: 'cus_1' },
        );
        expect(run).not.toHaveBeenCalled();
        expect(calls.writeRefused).not.toHaveBeenCalled();
    });

    it('runs what was asked, not what is sent along', async () => {
        calls.useConfirmation.mockResolvedValue({
            customerId: 'cus_1',
            points: 5,
        });
        expect(await start(CODE)).toBe('did it');
        expect(calls.useConfirmation).toHaveBeenCalledExactlyOnceWith(
            scope,
            PERSON,
            'invented-code',
            { action: StaffAction.PointsCorrect, channel: Channel.Dashboard },
        );
        expect(run).toHaveBeenCalledExactlyOnceWith(
            { customerId: 'cus_1', points: 5 },
            expect.any(String),
        );
    });

    it.each([ProblemCode.ConfirmationUsed, ProblemCode.NotAllowed])(
        'does nothing with a code that gives %s, and logs it once',
        async (problem) => {
            calls.useConfirmation.mockImplementation(async () =>
                throwProblem(problem, {}),
            );
            await expect(start(CODE)).rejects.toMatchObject({
                code: `shop:${problem}`,
            });
            expect(run).not.toHaveBeenCalled();
            expect(calls.writeRefused).not.toHaveBeenCalled();
        },
    );

    it('refuses the code of somebody else than the address names', async () => {
        calls.useConfirmation.mockResolvedValue({
            customerId: 'cus_2',
            points: 5,
        });
        await expect(start(CODE)).rejects.toMatchObject({
            code: 'shop:not_found',
        });
        expect(run).not.toHaveBeenCalled();
        expect(calls.writeRefused).toHaveBeenCalledOnce();
    });

    it('asks nothing when it was done before', async () => {
        expect(await start({ points: 5 }, true)).toBe('done before');
        expect(calls.askConfirmation).not.toHaveBeenCalled();
    });

    it('writes a fault with the key of the work', async () => {
        calls.useConfirmation.mockResolvedValue({
            customerId: 'cus_1',
            points: 5,
        });
        run.mockRejectedValueOnce(new Error('Invented fault'));
        await expect(start(CODE)).rejects.toThrow('Invented fault');
        const key = run.mock.calls[0]?.[1];
        expect(calls.writeLog).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({ key, result: 'failed' }),
        );
    });
});
