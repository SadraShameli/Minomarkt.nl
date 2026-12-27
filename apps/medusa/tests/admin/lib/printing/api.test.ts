import {
    callOf,
    type PretendFetch,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { printing } from '~/admin/i18n/printing';
import { explainPrintProblem, readPrintBoard } from '~/admin/lib/printing/api';
import { PrintRefusal } from '~/modules/printing/refusals';

const ask = vi.fn<PretendFetch>();

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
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
