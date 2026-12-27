import { captureRepeated } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { askFallback } from '~/features/search/fallback-action';

const { readListAtAlgolia, readMenu, readSearchPages, searchOurselves } =
    vi.hoisted(() => ({
        readListAtAlgolia: vi.fn(),
        readMenu: vi.fn(),
        readSearchPages: vi.fn(),
        searchOurselves: vi.fn(),
    }));

vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<object>()),
    captureRepeated: vi.fn(),
}));
vi.mock('~/server/content/search-pages', () => ({ readSearchPages }));
vi.mock('~/server/shop', () => ({ readMenu }));
vi.mock('~/features/search/server/search-algolia', () => ({
    readListAtAlgolia,
}));
vi.mock('~/features/search/server/search-fallback', () => ({
    searchOurselves,
}));

const LIST = { appId: 'APP', listName: 'site_v4', searchKey: 'invented' };

beforeEach(() => {
    vi.mocked(captureRepeated).mockClear();
    readListAtAlgolia.mockReset().mockResolvedValue(LIST);
    readMenu.mockReset().mockResolvedValue({
        dishes: [
            {
                address: 'wrap-kip',
                id: 'dish_1',
                name: 'Wrap kip',
                photo: null,
                text: 'Met sla',
            },
        ],
        packages: [],
    });
    readSearchPages.mockReset().mockResolvedValue([
        {
            address: '/catering/',
            group: 'pages',
            id: 'pages-3',
            image: null,
            summary: 'Voor feesten',
            text: '',
            title: 'Catering',
            topics: [],
        },
    ]);
    searchOurselves.mockReset().mockResolvedValue([
        { group: 'products', id: 'dish_1' },
        { group: 'products', id: 'dish_gone' },
        { group: 'pages', id: 'pages-3' },
    ]);
});

describe('the answer of our own search', () => {
    it('holds what a row shows, and leaves out what is gone', async () => {
        await expect(askFallback({ most: 8, word: 'Kip' })).resolves.toEqual({
            hits: [
                {
                    excerpt: 'Met sla',
                    group: 'products',
                    image: null,
                    objectID: 'dish_1',
                    title: 'Wrap kip',
                    url: '/gerecht/wrap-kip/',
                },
                {
                    excerpt: 'Voor feesten',
                    group: 'pages',
                    image: null,
                    objectID: 'pages-3',
                    title: 'Catering',
                    url: '/catering/',
                },
            ],
            list: LIST,
        });
        expect(searchOurselves).toHaveBeenCalledWith('kip');
    });

    it('holds no more than was asked', async () => {
        const { hits } = await askFallback({ most: 1, word: 'kip' });
        expect(hits).toHaveLength(1);
    });

    it.each([
        null,
        { most: 8, word: '' },
        { most: 8, word: 'a'.repeat(101) },
        { most: 1000, word: 'kip' },
    ])('is empty for a question it cannot read', async (question) => {
        const { hits } = await askFallback(question);
        expect(hits).toEqual([]);
        expect(searchOurselves).not.toHaveBeenCalled();
    });

    it.each([
        [
            'the search',
            () => searchOurselves.mockRejectedValue(new Error('Away')),
        ],
        [
            'the menu',
            () =>
                readMenu.mockResolvedValue({
                    code: ProblemCode.Busy,
                    values: {},
                }),
        ],
    ])('is nothing when %s does not answer', async (_name, prepare) => {
        prepare();
        const { hits } = await askFallback({ most: 8, word: 'kip' });
        expect(hits).toBeNull();
        expect(captureRepeated).toHaveBeenCalledOnce();
    });
});
