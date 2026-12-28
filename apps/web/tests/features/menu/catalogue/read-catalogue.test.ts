import { ProblemCode } from '@minomarkt/shared/problems';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    type AskedCatalogue,
    readCatalogue,
} from '~/features/menu/catalogue/read-catalogue';

import { MENU } from './examples';

const calls = vi.hoisted(() => ({
    readMenu: vi.fn(),
    readMenus: vi.fn(),
    readPageLinks: vi.fn(),
    readSettings: vi.fn(),
    redirect: vi.fn(),
    searchSite: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({ redirect: calls.redirect }));
vi.mock('react', async (original) => ({
    ...(await original<object>()),
    cache: (read: unknown) => read,
}));
vi.mock('~/features/search/server', () => ({ searchSite: calls.searchSite }));
vi.mock('~/server/content/menus', () => ({ readMenus: calls.readMenus }));
vi.mock('~/server/content/page-links', () => ({
    readPageLinks: calls.readPageLinks,
}));
vi.mock('~/server/shop', () => ({
    readMenu: calls.readMenu,
    readSettings: calls.readSettings,
}));

function read(change: Partial<AskedCatalogue> = {}) {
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
    calls.readSettings.mockResolvedValue({ ordering: { depositMode: 'off' } });
    calls.redirect.mockImplementation((address: string) => {
        throw new Error(`temporary ${address}`);
    });
});

afterEach(() => {
    vi.resetAllMocks();
});

it('gives all listed dishes without a search', async () => {
    const { isAnswered, orderPageName, view } = await read();
    expect(view.dishes).toHaveLength(7);
    expect(isAnswered).toBe(true);
    expect(orderPageName).toBe('Eten bestellen');
    expect(calls.searchSite).not.toHaveBeenCalled();
});

it('keeps the order of the search', async () => {
    calls.searchSite.mockResolvedValue({ dishIds: ['cola', 'ayran', 'weg'] });
    const { view } = await read({ asked: { zoek: 'drinken' } });
    expect(view.dishes.map(({ dish }) => dish.id)).toEqual(['cola', 'ayran']);
});

it('knows that a search without an answer is not an empty one', async () => {
    calls.searchSite.mockResolvedValue(null);
    await expect(read({ asked: { zoek: 'cola' } })).resolves.toMatchObject({
        isAnswered: false,
        view: { dishes: [] },
    });
});

it.each([
    [{ categorie: 'drinken' }, 'temporary /categorie/drinken/'],
    [{ pagina: '9' }, 'temporary /producten/'],
])('sends %o to its right address', async (asked, expected) => {
    await expect(read({ asked })).rejects.toThrow(expected);
});

it('fails loud when the shop gives no answer', async () => {
    calls.readMenu.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
    await expect(read()).rejects.toThrow('The menu gave no answer: busy');
});
