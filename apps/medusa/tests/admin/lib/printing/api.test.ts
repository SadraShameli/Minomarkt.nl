import {
    callOf,
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { printing } from '~/admin/i18n/printing';
import {
    explainPrintProblem,
    forgetShownRequests,
    printAgain,
    readPrintBoard,
} from '~/admin/lib/printing/api';
import { PrintRefusal } from '~/modules/printing/refusals';

const ask = vi.fn<PretendFetch>();
const Sent = z.object({ orderId: z.string(), requestId: z.string() });

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

function sentRequests(): string[] {
    return ask.mock.calls.map(
        ([, request]) => Sent.parse(readBody(request)).requestId,
    );
}

function refused(state: string | null): Response {
    return Response.json(
        {
            code: ProblemCode.NotPossibleNow,
            values: { at: null, person: null, state },
        },
        { status: 409 },
    );
}

describe('a new print', () => {
    it('is the same request after no answer, until the board shows it', async () => {
        ask.mockRejectedValueOnce(new Error('offline'));
        const lost = await printAgain('order-lost');
        expect(lost).toMatchObject({
            isDone: false,
            problem: { key: 'problems.no_answer' },
        });
        ask.mockResolvedValueOnce(Response.json({ id: 'job' }));
        await printAgain('order-lost');
        const [first, second] = sentRequests();
        expect(second).toBe(first);

        forgetShownRequests({
            jobs: [
                { orderId: 'order-lost', requestId: first ?? '' },
            ] as Parameters<typeof forgetShownRequests>[0]['jobs'],
        });
        ask.mockResolvedValueOnce(Response.json({ id: 'other' }));
        await printAgain('order-lost');
        expect(sentRequests()[2]).not.toBe(first);
    });

    it('is a new request after a refusal', async () => {
        ask.mockResolvedValueOnce(refused(PrintRefusal.JobActive));
        const answer = await printAgain('order-refused');
        expect(answer).toMatchObject({
            problem: { key: 'reasons.job_active' },
        });
        ask.mockResolvedValueOnce(Response.json({ id: 'job' }));
        await printAgain('order-refused');
        const [first, second] = sentRequests();
        expect(second).not.toBe(first);
    });
});

describe('a refusal', () => {
    it('has a text for every reason of the server', () => {
        expect(Object.keys(printing.reasons).toSorted()).toEqual(
            Object.values(PrintRefusal).toSorted(),
        );
    });

    it('names who was first', () => {
        expect(
            explainPrintProblem({
                code: ProblemCode.AlreadyDone,
                values: { at: null, person: 'Sam', state: null },
            }),
        ).toEqual({
            key: 'problems.already_done_by',
            values: { person: 'Sam' },
        });
    });
});

describe('the board', () => {
    it('says when it refreshes by itself', async () => {
        ask.mockResolvedValue(new Response(null, { status: 503 }));
        await expect(readPrintBoard(true)).rejects.toThrow('503');
        expect(callOf(ask, 0)[1].headers).toEqual({
            'x-own-refresh': '1',
        });
    });
});
