import {
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { ProblemCode } from '@minomarkt/shared/problems';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';

const { prompt, warning } = vi.hoisted(() => ({
    prompt: vi.fn(),
    warning: vi.fn(),
}));

vi.mock('@medusajs/ui', () => ({ toast: { warning } }));

vi.mock('~/admin/components/access/ask-question', () => ({
    askQuestion: prompt,
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string | string[]) => [key].flat().at(-1),
    }),
}));

const ACTION = {
    address: '/admin/shop/system/refresh',
    body: { all: true },
    title: 'Verversen',
} as const;
const QUESTION = {
    code: ProblemCode.NeedsConfirmation,
    values: {
        code: 'invented-code',
        expiresAt: '2027-01-09T12:05:00.000Z',
        lines: ['Alles wordt ververst.', 'Dat duurt even.'],
        orders: null,
    },
};

const ask = vi.fn<PretendFetch>();

function answerWith(status: number, body: unknown): void {
    ask.mockResolvedValueOnce(Response.json(body, { status }));
}

function bodies(): unknown[] {
    return ask.mock.calls.map(([address, request]) => [
        address,
        readBody(request),
    ]);
}

async function run() {
    const { result } = renderHook(() => useConfirmedAction());
    return act(() => result.current.run(ACTION));
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('an action with a question', () => {
    it('shows the lines of the server and sends only the code', async () => {
        answerWith(409, QUESTION);
        answerWith(200, { emptied: 3 });
        prompt.mockResolvedValue(true);
        expect(await run()).toEqual({ answer: { emptied: 3 }, isDone: true });
        expect(prompt).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                lines: ['Alles wordt ververst.', 'Dat duurt even.'],
            }),
        );
        expect(bodies()).toEqual([
            [ACTION.address, { all: true }],
            [ACTION.address, { confirmation: 'invented-code' }],
        ]);
    });

    it('tells the server when it is cancelled', async () => {
        answerWith(409, QUESTION);
        answerWith(200, { success: true });
        prompt.mockResolvedValue(false);
        expect(await run()).toEqual({ isCancelled: true, isDone: false });
        expect(bodies().at(-1)).toEqual([
            '/admin/shop/confirmations/cancel',
            { code: 'invented-code' },
        ]);
    });

    it('asks again when the server has a second question', async () => {
        answerWith(409, QUESTION);
        answerWith(409, QUESTION);
        answerWith(200, {});
        prompt.mockResolvedValue(true);
        await run();
        expect(prompt).toHaveBeenCalledTimes(2);
    });

    it('explains a refusal and a call without an answer', async () => {
        answerWith(403, { code: ProblemCode.NotAllowed, values: {} });
        await run();
        expect(warning).toHaveBeenLastCalledWith('problems.not_allowed');
        ask.mockRejectedValueOnce(new Error('no network'));
        expect(await run()).toEqual({
            isDone: false,
            isUnanswered: true,
            problem: null,
        });
        expect(warning).toHaveBeenLastCalledWith('problems.no_answer');
        answerWith(500, null);
        expect(await run()).toEqual({ isDone: false, problem: null });
        expect(warning).toHaveBeenLastCalledWith('problems.general');
    });

    it('says that there was no answer after the confirmation', async () => {
        answerWith(409, QUESTION);
        ask.mockRejectedValueOnce(new Error('no network'));
        prompt.mockResolvedValue(true);
        const onRefused = vi.fn();
        const { result } = renderHook(() => useConfirmedAction());
        await act(() => result.current.run({ ...ACTION, onRefused }));
        expect(onRefused).toHaveBeenCalledExactlyOnceWith(null, true);
    });

    it('makes its button from the question and gives a refusal away', async () => {
        answerWith(409, QUESTION);
        answerWith(409, { code: ProblemCode.Busy, values: {} });
        prompt.mockResolvedValue(true);
        const onRefused = vi.fn();
        const { result } = renderHook(() => useConfirmedAction());
        await act(() =>
            result.current.run({
                ...ACTION,
                cancelText: 'Nee, terug',
                confirmText: ({ lines }) => `Ja, ${lines.length} regels`,
                onRefused,
            }),
        );
        expect(prompt).toHaveBeenCalledWith(
            expect.objectContaining({
                cancelText: 'Nee, terug',
                confirmText: 'Ja, 2 regels',
            }),
        );
        expect(onRefused).toHaveBeenCalledWith(
            { code: ProblemCode.Busy, values: {} },
            false,
        );
        expect(warning).not.toHaveBeenCalled();
    });
});
