import {
    callOf,
    type PretendFetch,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readReviews } from '~/admin/routes/beoordelingen/parts/read';

const ask = vi.fn<PretendFetch>();

function isMarked(call: number): boolean {
    return new Headers(callOf(ask, call)[1].headers).has('x-own-refresh');
}

beforeEach(() => {
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async () =>
        Response.json({
            dishes: [],
            numbers: { approved: 0, refused: 0, waiting: 0 },
            reviews: [],
            total: 0,
        }),
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('reading reviews for the page', () => {
    it('marks only a refresh that the page makes by itself', async () => {
        await readReviews(new URLSearchParams(), false);
        await readReviews(new URLSearchParams(), true);
        expect([isMarked(0), isMarked(1)]).toEqual([false, true]);
    });
});
