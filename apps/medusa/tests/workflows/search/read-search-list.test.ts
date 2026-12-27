import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readSearchList } from '~/workflows/search/read-search-list';

const LIST = 'test_site_v3';
const raw = vi.fn();
const scope = { resolve: () => ({ raw }) } as unknown as MedusaContainer;

function hold(...names: string[]): void {
    raw.mockResolvedValue({
        rows: names.map((name) => ({ physical_name: name })),
    });
}

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'test');
    raw.mockReset();
    hold(LIST);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the name of the list at Algolia', () => {
    it('is the version that is in use', async () => {
        await expect(readSearchList(scope)).resolves.toBe(LIST);
        expect(raw).toHaveBeenCalledWith(
            expect.stringContaining('"active_version"'),
            ['site'],
        );
    });

    it('is null without a list', async () => {
        hold();
        await expect(readSearchList(scope)).resolves.toBeNull();
    });

    it.each([
        ['on a computer', 'local', LIST],
        ['for a live list on a test system', 'test', 'live_site_v3'],
    ])('is null %s', async (_name, mode, list) => {
        vi.stubEnv('SHOP_MODE', mode);
        hold(list);
        await expect(readSearchList(scope)).resolves.toBeNull();
    });
});
