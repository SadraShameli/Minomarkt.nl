import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readSearchLists } from '~/workflows/search/read-search-lists';
import { SITE_LISTS } from '~/workflows/search/search-lists';

const raw = vi.fn();
const scope = { resolve: () => ({ raw }) } as unknown as MedusaContainer;

function hold(names: Readonly<Record<string, string>>): void {
    raw.mockResolvedValue({
        rows: Object.entries(names).map(([name, physical_name]) => ({
            name,
            physical_name,
        })),
    });
}

beforeEach(() => {
    vi.stubEnv('SHOP_MODE', 'test');
    raw.mockReset();
    hold({
        site: 'minomarkt_test_site_v3',
        site_tr: 'minomarkt_test_site_tr_v1',
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the names of the lists at Algolia', () => {
    it('are the versions in use, per language', async () => {
        await expect(readSearchLists(scope)).resolves.toEqual({
            nl: 'minomarkt_test_site_v3',
            tr: 'minomarkt_test_site_tr_v1',
        });
        expect(raw).toHaveBeenCalledWith(
            expect.stringContaining('"active_version"'),
            [Object.values(SITE_LISTS)],
        );
    });

    it('are none without a list', async () => {
        hold({});
        await expect(readSearchLists(scope)).resolves.toEqual({});
    });

    it.each([
        ['on a computer', 'local', 'minomarkt_test_site_v3'],
        ['for a live list on a test system', 'test', 'minomarkt_live_site_v3'],
    ])('are none %s', async (_name, mode, list) => {
        vi.stubEnv('SHOP_MODE', mode);
        hold({ site: list });
        await expect(readSearchLists(scope)).resolves.toEqual({});
    });
});
