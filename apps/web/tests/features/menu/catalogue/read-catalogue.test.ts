import { ProblemCode } from '@minomarkt/shared/problems';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ShopItemKind } from '~/content/fields/shop-items';
import {
    type CatalogueQuestion,
    readCatalogue,
} from '~/features/menu/catalogue/read-catalogue';

import { MENU } from './examples';

const calls = vi.hoisted(() => ({
    permanentRedirect: vi.fn(),
    readMenu: vi.fn(),
    readMenus: vi.fn(),
    readPageLinks: vi.fn(),
    readRedirects: vi.fn(),
    redirect: vi.fn(),
    searchSite: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({
    permanentRedirect: calls.permanentRedirect,
    redirect: calls.redirect,
}));
vi.mock('react', async (original) => ({
    ...(await original<object>()),
    cache: (read: unknown) => read,
}));
vi.mock('~/features/search/server', () => ({ searchSite: calls.searchSite }));
vi.mock('~/server/content/menus', () => ({ readMenus: calls.readMenus }));
vi.mock('~/server/content/page-links', () => ({
    readPageLinks: calls.readPageLinks,
}));
vi.mock('~/server/content/redirects', () => ({
    readRedirects: calls.readRedirects,
}));
vi.mock('~/server/shop', () => ({ readMenu: calls.readMenu }));

function read(change: Partial<CatalogueQuestion> = {}) {
    return readCatalogue({
        asked: {},
        firstCategoryIds: [],
        path: '/producten/',
        place: null,
        ...change,
    });
}

beforeEach(() => {
    calls.readMenu.mockResolvedValue(MENU);
    calls.readMenus.mockResolvedValue({ main: [] });
    calls.readPageLinks.mockResolvedValue({ order: null });
    calls.readRedirects.mockResolvedValue([
        {
            from: '/product-category/dranken/',
            goal: {
                id: 'drinken',
                kind: ShopItemKind.Category,
                type: 'shop',
            },
        },
    ]);
    calls.permanentRedirect.mockImplementation((address: string) => {
        throw new Error(`permanent ${address}`);
    });
    calls.redirect.mockImplementation((address: string) => {
        throw new Error(`temporary ${address}`);
    });
});

afterEach(() => {
    vi.resetAllMocks();
});

it('gives all listed dishes without a search', async () => {
    const { found, isAnswered, orderPageName } = await read();
    expect(found).toHaveLength(7);
    expect(isAnswered).toBe(true);
    expect(orderPageName).toBe('Eten bestellen');
    expect(calls.searchSite).not.toHaveBeenCalled();
});

it('keeps the order of the search', async () => {
    calls.searchSite.mockResolvedValue({ dishIds: ['cola', 'ayran', 'weg'] });
    const { found } = await read({ asked: { _product_search: 'drinken' } });
    expect(found.map(({ id }) => id)).toEqual(['cola', 'ayran']);
});

it('knows that a search without an answer is not an empty one', async () => {
    calls.searchSite.mockResolvedValue(null);
    await expect(
        read({ asked: { _product_search: 'cola' } }),
    ).resolves.toMatchObject({ found: [], isAnswered: false });
});

it.each([
    [{ _product_category: 'dranken' }, 'permanent /product-category/drinken/'],
    [{ _paged: '9' }, 'temporary /producten/'],
])('sends %o to its right address', async (asked, expected) => {
    await expect(read({ asked })).rejects.toThrow(expected);
});

it('fails loud when the shop gives no answer', async () => {
    calls.readMenu.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
    await expect(read()).rejects.toThrow('The menu gave no answer: busy');
});
