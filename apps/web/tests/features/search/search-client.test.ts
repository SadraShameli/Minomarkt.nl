import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeSearchClient } from '~/features/search/search-client';

const { askFallback, liteClient, searchForHits } = vi.hoisted(() => ({
    askFallback: vi.fn(),
    liteClient: vi.fn(),
    searchForHits:
        vi.fn<(asked: { readonly requests: readonly object[] }) => unknown>(),
}));

vi.mock('algoliasearch/lite', () => ({ liteClient }));
vi.mock('~/features/search/fallback-action', () => ({ askFallback }));
vi.mock('~/lib/i18n/document-locale', () => ({ documentLocale: () => 'nl' }));

const LIST = { appId: 'APP', listName: 'site_v3', searchKey: 'invented' };
const NEWER = { ...LIST, listName: 'site_v4' };
const OWN_HIT = {
    excerpt: '',
    group: 'products',
    image: null,
    objectID: 'dish_own',
    title: 'Wrap kip',
    url: '/gerecht/wrap-kip/',
};
const THEIR_ANSWER = {
    hits: [{ objectID: 'dish_1' }],
    queryID: 'query_1',
};

function makeClient(list: typeof LIST | null = LIST, token?: string) {
    const client = makeSearchClient({
        list,
        readVisitorToken: () => token ?? null,
    });
    return async (query: string) => {
        const { results } = await client.search([
            { indexName: 'site', params: { hitsPerPage: 8, query } },
        ] as never);
        return results[0] as unknown as {
            hits: { objectID: string }[];
        };
    };
}

beforeEach(() => {
    liteClient.mockReset().mockReturnValue({ searchForHits });
    searchForHits.mockReset().mockResolvedValue({ results: [THEIR_ANSWER] });
    askFallback.mockReset().mockResolvedValue({ hits: [OWN_HIT], list: LIST });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('searching in the browser', () => {
    it('asks Algolia, and no counting before a yes', async () => {
        const answer = await makeClient()('kip');
        expect(answer).toMatchObject({ ...THEIR_ANSWER, index: 'site_v3' });
        const request = searchForHits.mock.calls[0]?.[0].requests[0];
        expect(request).toMatchObject({
            analytics: false,
            clickAnalytics: false,
            hitsPerPage: 8,
            indexName: 'site_v3',
            query: 'kip',
        });
        expect(request).not.toHaveProperty('userToken');
        expect(askFallback).not.toHaveBeenCalled();
    });

    it('is counted under the visitor token after a yes', async () => {
        await makeClient(LIST, 'anonymous-1')('kip');
        expect(searchForHits.mock.calls[0]?.[0].requests[0]).toMatchObject({
            analytics: true,
            clickAnalytics: true,
            userToken: 'anonymous-1',
        });
    });

    it.each(['', '  ', '!?'])('asks nothing for "%s"', async (query) => {
        expect((await makeClient()(query)).hits).toEqual([]);
        expect(searchForHits).not.toHaveBeenCalled();
        expect(askFallback).not.toHaveBeenCalled();
    });
});

describe('our own search in the browser', () => {
    it('answers after an error, with the found letters marked', async () => {
        searchForHits.mockRejectedValue(new Error('Away'));
        const { hits } = await makeClient()('kip');
        expect(askFallback).toHaveBeenCalledWith({ most: 8, word: 'kip' });
        const title: unknown = expect.objectContaining({
            value: 'Wrap __ais-highlight__kip__/ais-highlight__',
        });
        expect(hits).toEqual([
            expect.objectContaining({
                objectID: 'dish_own',
                _highlightResult: { title },
            }),
        ]);
    });

    it('answers after 2 seconds of silence', async () => {
        vi.useFakeTimers();
        searchForHits.mockReturnValue(new Promise(() => undefined));
        const found = makeClient()('kip');
        await vi.advanceTimersByTimeAsync(2000);
        expect((await found).hits[0]?.objectID).toBe('dish_own');
    });

    it('answers at once without a list', async () => {
        await makeClient(null)('kip');
        expect(searchForHits).not.toHaveBeenCalled();
        expect(askFallback).toHaveBeenCalledTimes(1);
    });

    it('gives way to the new list when the old one is gone', async () => {
        searchForHits.mockRejectedValueOnce(new Error('No list'));
        askFallback.mockResolvedValue({ hits: [OWN_HIT], list: NEWER });
        const search = makeClient();
        await search('kip');
        const answer = await search('wrap');
        expect(answer).toMatchObject({ ...THEIR_ANSWER, index: 'site_v4' });
        expect(askFallback).toHaveBeenCalledTimes(1);
    });

    it('is an error when it fails too', async () => {
        searchForHits.mockRejectedValue(new Error('Away'));
        askFallback.mockResolvedValue({ hits: null, list: null });
        await expect(makeClient()('kip')).rejects.toThrow('No search');
    });
});
