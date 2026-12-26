import { ShopMode } from '@minomarkt/shared/mode';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EXAMPLES } from '~/app/(site)/onderdelen/example-list';
import PartsPage, { metadata } from '~/app/(site)/onderdelen/page';

const NOT_FOUND = 'not found';

vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

vi.mock('next/navigation', () => ({
    notFound: () => {
        throw new Error(NOT_FOUND);
    },
}));

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the page with all parts', () => {
    it('does not exist in the live shop', async () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Live);
        await expect(PartsPage()).rejects.toThrow(NOT_FOUND);
    });

    it.each([ShopMode.Local, ShopMode.Test])(
        'opens in the mode %s',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            await expect(PartsPage()).resolves.toBeDefined();
        },
    );

    it('stays out of search engines', () => {
        expect(metadata.robots).toEqual({ follow: false, index: false });
    });

    it('names every example once', () => {
        const names = EXAMPLES.map(({ name }) => name);
        expect(new Set(names).size).toBe(names.length);
    });
});
