import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SearchScreen } from '~/features/search/page/search-screen';

const { countSearchWord, readMenu, searchSite } = vi.hoisted(() => ({
    countSearchWord: vi.fn(),
    readMenu: vi.fn(),
    searchSite: vi.fn(),
}));

vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('~/server/content/articles', () => ({ readArticles: vi.fn() }));
vi.mock('~/server/content/search-pages', () => ({ readSearchPages: vi.fn() }));
vi.mock('~/server/shop', () => ({
    readMenu,
    readSettings: async () => ({ ordering: { depositMode: 'off' } }),
}));
vi.mock('~/features/search/server', () => ({ countSearchWord, searchSite }));
vi.mock('~/features/search/search-data', () => ({
    readFavourites: async () => [],
    readSearchCategories: async () => [
        { count: '2 gerechten', name: 'Salades', photo: null, url: '#salades' },
    ],
    readSearchData: async () => ({
        drawings: {},
        favourites: [],
        list: null,
        prices: {},
    }),
}));
vi.mock('~/features/search/page/search-opening', () => ({
    SearchOpening: ({ drawing, status }: Record<string, string>) => (
        <h1 data-drawing={drawing}>{status}</h1>
    ),
}));
vi.mock('~/components/part-messages', () => ({
    PartMessages: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('~/components/page/list', () => ({
    List: ({
        children,
        hasFailed,
    }: {
        children: ReactNode;
        hasFailed: boolean;
    }) => <div data-failed={hasFailed}>{children}</div>,
    ListResults: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('~/features/menu', () => ({
    DishCard: () => null,
    DishRow: () => null,
    dishesInOrder: () => [],
    listedDishes: () => [],
    MeasureResults: () => null,
    PackageRow: () => null,
    RowTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));

async function show(word: string): Promise<void> {
    render(await SearchScreen({ asked: { group: null, page: 1, word } }));
}

beforeEach(() => {
    readMenu.mockResolvedValue({ categories: [], dishes: [], packages: [] });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('the search page', () => {
    it('says that no search answered, and still shows a way on', async () => {
        searchSite.mockResolvedValue(null);
        await show('pizza');
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
            'Geen antwoord voor “pizza”',
        );
        expect(document.body.textContent).toContain('Zoeken lukt nu even niet');
        expect(document.body.textContent).toContain('Salades');
        expect(document.querySelector('[data-failed=true]')).not.toBeNull();
        expect(countSearchWord).not.toHaveBeenCalled();
    });

    it('says that nothing was found, and counts the word', async () => {
        searchSite.mockResolvedValue({
            articleIds: [],
            dishIds: [],
            packageIds: [],
            pageIds: [],
        });
        await show('xyz');
        const title = screen.getByRole('heading', { level: 1 });
        expect(title.textContent).toBe('Geen resultaten voor “xyz”');
        expect(title.dataset.drawing).toBe('empty-plate');
        expect(document.querySelector('[data-failed=true]')).toBeNull();
        expect(countSearchWord).toHaveBeenCalledWith({
            results: 0,
            word: 'xyz',
        });
    });

    it('asks nothing without a word', async () => {
        await show('');
        expect(searchSite).not.toHaveBeenCalled();
        expect(countSearchWord).not.toHaveBeenCalled();
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
            'Waar ben je naar op zoek?',
        );
    });
});
