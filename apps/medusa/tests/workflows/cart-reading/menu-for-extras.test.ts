import type { MedusaContainer } from '@medusajs/framework/types';
import { Locale } from '@minomarkt/shared/values/locale';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { readMenuForExtras } from '~/workflows/cart-reading/menu-for-extras';

const { forNobody, readStoredSale } = vi.hoisted(() => ({
    forNobody: vi.fn((work: () => unknown) => work()),
    readStoredSale: vi.fn(),
}));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));
vi.mock('~/workflows/menu/in-language', () => ({
    storedInLanguage: async (_: unknown, __: unknown, stored: object) => stored,
}));
vi.mock('~/workflows/menu/menu-history', () => ({ readRatings: vi.fn() }));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    assembleCards: () => [],
    assembleSale: () => [],
}));
vi.mock('~/workflows/menu/stored-catalogue', () => ({
    readCategories: () => Promise.resolve([]),
    readStoredSale,
}));

const scope = {} as MedusaContainer;

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.advanceTimersByTime(60_000);
    vi.useRealTimers();
    vi.resetAllMocks();
});

it('reads the menu once a minute for all carts', async () => {
    readStoredSale.mockResolvedValue({});
    await Promise.all([readMenuForExtras(scope), readMenuForExtras(scope)]);
    vi.advanceTimersByTime(59_999);
    await readMenuForExtras(scope);
    expect(readStoredSale).toHaveBeenCalledOnce();
    expect(forNobody).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1);
    await readMenuForExtras(scope);
    expect(readStoredSale).toHaveBeenCalledTimes(2);
});

it('keeps one menu for each language', async () => {
    readStoredSale.mockResolvedValue({});
    await readMenuForExtras(scope, Locale.Turkish);
    await readMenuForExtras(scope, Locale.Arabic);
    await readMenuForExtras(scope, Locale.Turkish);
    expect(readStoredSale).toHaveBeenCalledTimes(2);
});

it('does not keep a menu that could not be read', async () => {
    readStoredSale.mockRejectedValueOnce(new Error('No database'));
    readStoredSale.mockResolvedValue({});
    const read = () => readMenuForExtras(scope, Locale.Polish);
    await expect(read()).rejects.toThrow('No database');
    await expect(read()).resolves.toBeDefined();
});
