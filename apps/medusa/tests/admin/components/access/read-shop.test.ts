import {
    callOf,
    type PretendFetch,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
    findInShop,
    readFromShop,
    RefusedReading,
    repeatOf,
} from '~/admin/components/access/read-shop';

const ask = vi.fn<PretendFetch>();
const ADDRESS = '/admin/shop/requests/formreq_1';
const Answer = z.object({ id: z.string() });

function refused(code: string, status: number): Response {
    return Response.json({ code, values: {} }, { status });
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
});

describe('reading from the shop', () => {
    it('gives only an answer with the right shape', async () => {
        ask.mockResolvedValueOnce(Response.json({ id: 'formreq_1' }));
        expect(await readFromShop(ADDRESS, Answer)).toEqual({
            id: 'formreq_1',
        });
        ask.mockResolvedValueOnce(Response.json({ id: 1 }));
        await expect(readFromShop(ADDRESS, Answer)).rejects.toThrow();
    });

    it('keeps the problem of a refusal', async () => {
        ask.mockResolvedValueOnce(refused('not_allowed', 403));
        const error: unknown = await readFromShop(ADDRESS, Answer).catch(
            (fault: unknown) => fault,
        );
        expect(error).toBeInstanceOf(RefusedReading);
        expect(error).toMatchObject({ problem: { code: 'not_allowed' } });
    });

    it('knows something that is gone from a fault', async () => {
        ask.mockResolvedValueOnce(refused('not_found', 404));
        expect(await findInShop(ADDRESS, Answer)).toBeNull();
        ask.mockResolvedValueOnce(Response.json({}, { status: 500 }));
        await expect(findInShop(ADDRESS, Answer)).rejects.toThrow();
    });

    it('marks only a refresh that the page makes by itself', async () => {
        const client = new QueryClient();
        const place = { client, queryKey: ['shop', 'requests'] };
        ask.mockImplementation(async () => Response.json({ id: 'formreq_1' }));
        await readFromShop(ADDRESS, Answer, repeatOf(place));
        client.setQueryData(place.queryKey, { id: 'formreq_1' });
        await readFromShop(ADDRESS, Answer, repeatOf(place));
        expect(
            [0, 1].map((call) =>
                new Headers(callOf(ask, call)[1].headers).has('x-own-refresh'),
            ),
        ).toEqual([false, true]);
    });
});
