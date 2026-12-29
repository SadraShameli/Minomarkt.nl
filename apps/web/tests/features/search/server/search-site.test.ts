import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ListGroup } from '@minomarkt/shared/values/search';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { searchSite } from '~/features/search/server';
import { forgetReadings } from '~/server/keep';

const {
    countSearchWord,
    liteClient,
    readSearchPages,
    readSettings,
    searchForHits,
    searchShop,
} = vi.hoisted(() => ({
    countSearchWord: vi.fn(),
    liteClient: vi.fn(),
    readSearchPages: vi.fn(),
    readSettings: vi.fn(),
    searchForHits:
        vi.fn<
            (asked: {
                readonly requests: readonly { readonly filters: string }[];
            }) => unknown
        >(),
    searchShop: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<object>()),
    captureError: vi.fn(),
}));
vi.mock('algoliasearch/lite', () => ({ liteClient }));
vi.mock('next/cache', () => ({
    unstable_cache: (read: () => Promise<unknown>) => read,
}));
vi.mock('~/server/content/articles', () => ({ readArticles: vi.fn() }));
vi.mock('~/server/content/search-pages', () => ({ readSearchPages }));
vi.mock('~/server/shop', () => ({
    countSearchWord,
    readSettings,
    searchShop,
}));

const BUSY = { code: ProblemCode.Busy, values: {} };
const OURS = {
    articleIds: ['7'],
    dishIds: ['dish_own'],
    packageIds: ['pack_own'],
    pageIds: ['3'],
};
const THEIRS = {
    articleIds: ['7'],
    dishIds: ['dish_1', 'dish_2'],
    packageIds: ['pack_1'],
    pageIds: ['3'],
};

function pageOf(id: string, title: string, values: object = {}): object {
    return {
        address: '/invented/',
        group: id.split('-', 1)[0],
        id,
        image: null,
        summary: '',
        text: '',
        title,
        topics: [],
        ...values,
    };
}

function setSearch(values: object = {}): void {
    readSettings.mockResolvedValue({
        search: {
            appId: 'APP',
            enabled: true,
            listName: 'minomarkt_test_site_v3',
            searchKey: 'invented',
            ...values,
        },
    });
}

beforeEach(() => {
    forgetReadings();
    vi.stubEnv('SHOP_MODE', 'test');
    vi.mocked(captureError).mockClear();
    liteClient.mockReset().mockReturnValue({ searchForHits });
    setSearch();
    searchForHits.mockReset().mockResolvedValue({
        results: [
            {
                hits: [
                    { group: 'products', objectID: 'dish_1' },
                    { group: 'bundles', objectID: 'pack_1' },
                    { group: 'products', objectID: 'dish_2' },
                    { group: 'articles', objectID: 'page:articles-7' },
                    { group: 'pages', objectID: 'page:pages-3' },
                ],
            },
        ],
    });
    searchShop
        .mockReset()
        .mockResolvedValue({ dishIds: ['dish_own'], packageIds: ['pack_own'] });
    readSearchPages
        .mockReset()
        .mockResolvedValue([
            pageOf('pages-3', 'Over kip'),
            pageOf('articles-7', 'Kip bewaren'),
        ]);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('searching with Algolia', () => {
    it('gives ids per kind and counts nobody', async () => {
        await expect(searchSite(' Kip ')).resolves.toEqual(THEIRS);
        expect(searchForHits).toHaveBeenCalledWith({
            requests: [
                expect.objectContaining({
                    analytics: false,
                    clickAnalytics: false,
                    indexName: 'minomarkt_test_site_v3',
                    query: 'kip',
                }),
            ],
        });
        expect(searchShop).not.toHaveBeenCalled();
    });

    it('asks only for the wanted kinds', async () => {
        await searchSite('kip', [ListGroup.Dishes, ListGroup.Packages]);
        expect(searchForHits.mock.calls[0]?.[0].requests[0]?.filters).toBe(
            'group:products OR group:bundles',
        );
    });

    it.each(['', '  ', '!?', '...'])('asks nothing for "%s"', async (word) => {
        await expect(searchSite(word)).resolves.toEqual({
            articleIds: [],
            dishIds: [],
            packageIds: [],
            pageIds: [],
        });
        expect(searchForHits).not.toHaveBeenCalled();
        expect(searchShop).not.toHaveBeenCalled();
    });
});

describe('our own search takes over', () => {
    it.each([
        ['an error', new Error('Refused')],
        [
            'a list that is gone',
            Object.assign(new Error('No list'), { status: 404 }),
        ],
    ])('after %s', async (_name, fault) => {
        searchForHits.mockRejectedValue(fault);
        await expect(searchSite('kip')).resolves.toEqual(OURS);
        const [error] = vi.mocked(captureError).mock.calls[0] ?? [];
        expect(String(error)).toBe(
            'Error: Algolia did not answer a search: Error',
        );
    });

    it('after 2 seconds without an answer', async () => {
        vi.useFakeTimers();
        searchForHits.mockReturnValue(new Promise(() => undefined));
        const found = searchSite('kip');
        await vi.advanceTimersByTimeAsync(2000);
        await expect(found).resolves.toEqual(OURS);
    });

    it.each([
        ['search is off', { enabled: false }],
        ['there is no list', { listName: null }],
        ['there is no key', { searchKey: '' }],
        [
            'the list is that of the live shop',
            { listName: 'minomarkt_live_site_v3' },
        ],
    ])('when %s', async (_name, values) => {
        setSearch(values);
        await expect(searchSite('kip')).resolves.toEqual(OURS);
        expect(liteClient).not.toHaveBeenCalled();
    });

    it('and gives way again when Algolia is back', async () => {
        searchForHits.mockRejectedValueOnce(new Error('Away'));
        await expect(searchSite('kip')).resolves.toEqual(OURS);
        await expect(searchSite('kip')).resolves.toEqual(OURS);
        expect(searchForHits).toHaveBeenCalledOnce();
        forgetReadings();
        await expect(searchSite('kip')).resolves.toEqual(THEIRS);
    });

    it('asks no pages when only dishes are wanted', async () => {
        setSearch({ enabled: false });
        await expect(
            searchSite('kip', [ListGroup.Dishes]),
        ).resolves.toMatchObject({ dishIds: ['dish_own'], pageIds: [] });
        expect(searchShop).toHaveBeenCalledWith({ kind: 'dish', word: 'kip' });
        expect(readSearchPages).not.toHaveBeenCalled();
    });

    it.each(['a'.repeat(101), 'b'.repeat(31)])(
        'finds nothing for a word that is too long',
        async (word) => {
            setSearch({ enabled: false });
            await expect(searchSite(word)).resolves.toMatchObject({
                dishIds: [],
            });
            expect(searchShop).not.toHaveBeenCalled();
        },
    );
});

describe('our own search in pages and articles', () => {
    beforeEach(() => {
        setSearch({ enabled: false });
        readSearchPages.mockResolvedValue([
            pageOf('pages-1', 'Halal grill', { text: 'Döner van kip.' }),
            pageOf('pages-2', 'Catering', { summary: 'KIPSCHOTEL en meer' }),
            pageOf('articles-3', 'Zo bak je kip', { topics: ['Halal'] }),
            pageOf('articles-4', 'Alles over kip'),
            pageOf('articles-5', 'Pizzadeeg'),
        ]);
    });

    it.each([
        ['kip', ['4', '3'], ['2', '1']],
        ['kip halal', ['3'], ['1']],
        ['DÖNER', [], ['1']],
        ['doner', [], ['1']],
    ])(
        'finds every word of "%s", in any part and by title',
        async (word, articleIds, pageIds) => {
            await expect(searchSite(word)).resolves.toMatchObject({
                articleIds,
                pageIds,
            });
        },
    );

    it('gives only the wanted kind', async () => {
        await expect(
            searchSite('kip', [ListGroup.Articles]),
        ).resolves.toMatchObject({ articleIds: ['4', '3'], pageIds: [] });
    });
});

it('gives no answer when both fail', async () => {
    searchForHits.mockRejectedValue(new Error('Away'));
    searchShop.mockResolvedValue(BUSY);
    await expect(searchSite('kip')).resolves.toBeNull();
});
