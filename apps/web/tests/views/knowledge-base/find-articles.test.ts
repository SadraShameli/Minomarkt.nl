import { beforeEach, describe, expect, it, vi } from 'vitest';

import { findArticles } from '~/views/knowledge-base/find-articles';

const { searchSite } = vi.hoisted(() => ({ searchSite: vi.fn() }));

vi.mock('~/features/search/server', () => ({ searchSite }));

const articles = ['1', '2', '3'].map((id) => ({ id }));

beforeEach(() => {
    searchSite.mockReset();
});

describe('finding an article', () => {
    it('keeps the order of the search and leaves out what is gone', async () => {
        searchSite.mockResolvedValue({ articleIds: ['3', '9', '1'] });
        await expect(findArticles('halal', articles)).resolves.toEqual({
            articles: [{ id: '3' }, { id: '1' }],
            hasFailed: false,
        });
        expect(searchSite).toHaveBeenCalledWith('halal', ['articles']);
    });

    it('finds nothing', async () => {
        searchSite.mockResolvedValue({ articleIds: [] });
        await expect(findArticles('xyz', articles)).resolves.toEqual({
            articles: [],
            hasFailed: false,
        });
    });

    it('keeps the whole list without an answer', async () => {
        searchSite.mockResolvedValue(null);
        await expect(findArticles('halal', articles)).resolves.toEqual({
            articles,
            hasFailed: true,
        });
    });

    it('asks nothing without a word', async () => {
        await findArticles('', articles);
        expect(searchSite).not.toHaveBeenCalled();
    });
});
