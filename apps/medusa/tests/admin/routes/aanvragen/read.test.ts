import {
    callOf,
    type PretendFetch,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readRequest, readRequests } from '~/admin/routes/aanvragen/parts/read';

import { inventRequest } from './invent-request.ts';

const ask = vi.fn<PretendFetch>();

function isMarked(call: number): boolean {
    return new Headers(callOf(ask, call)[1].headers).has('x-own-refresh');
}

beforeEach(() => {
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('reading requests for the page', () => {
    it('marks only a refresh that the page makes by itself', async () => {
        const numbers = Object.fromEntries(
            ['inbox', 'unread', 'closed', 'doubtful', 'spam', 'trash'].map(
                (view) => [view, 0],
            ),
        );
        ask.mockImplementation(async () =>
            Response.json({ numbers, requests: [], total: 0, unread: 0 }),
        );
        await readRequests(new URLSearchParams(), false);
        await readRequests(new URLSearchParams(), true);
        expect([isMarked(0), isMarked(1)]).toEqual([false, true]);
    });

    it('knows a request that is gone from a fault', async () => {
        ask.mockResolvedValueOnce(
            Response.json({ code: 'not_found', values: {} }, { status: 404 }),
        );
        expect(await readRequest('formreq_1', false)).toBeNull();
        ask.mockResolvedValueOnce(Response.json({}, { status: 500 }));
        await expect(readRequest('formreq_1', false)).rejects.toThrow();
        ask.mockResolvedValueOnce(
            Response.json({ assignees: [], request: inventRequest() }),
        );
        expect((await readRequest('formreq_1', false))?.request.id).toBe(
            'formreq_1',
        );
    });
});
