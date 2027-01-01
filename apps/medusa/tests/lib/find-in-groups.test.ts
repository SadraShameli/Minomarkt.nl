import { captureError } from '@minomarkt/observability/logger';
import { describe, expect, it, vi } from 'vitest';

import { findInGroups } from '~/lib/find-in-groups';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

const ITEMS = Array.from({ length: 600 }, (_, place) => place);

describe('findInGroups', () => {
    it('looks at every item once and keeps the order', async () => {
        const seen: number[] = [];
        const found = await findInGroups(ITEMS, async (group) => {
            seen.push(...group);
            return group.filter((item) => item % 100 === 0);
        });
        expect(seen).toEqual(ITEMS);
        expect(found).toEqual([0, 100, 200, 300, 400, 500]);
    });

    it('gives a whole group back when looking at it fails', async () => {
        const fault = new Error('invented fault');
        const found = await findInGroups(ITEMS, async (group) => {
            if (group.includes(0)) {
                throw fault;
            }
            return [];
        });
        expect(found).toEqual(ITEMS.slice(0, found.length));
        expect(found.length).toBeGreaterThan(0);
        expect(found.length).toBeLessThan(ITEMS.length);
        expect(captureError).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ cause: fault }),
            expect.anything(),
        );
    });
});
