import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it, vi } from 'vitest';

import { readItemsNow } from '~/workflows/menu/read-items-now';

const { readPresent } = vi.hoisted(() => ({ readPresent: vi.fn() }));

vi.mock('~/workflows/menu/read-present', () => ({ readPresent }));

const scope = {} as unknown as MedusaContainer;

it('gives only what was asked and leaves out what is gone', async () => {
    readPresent.mockResolvedValue({
        items: {
            dishes: [{ id: 'soup' }, { id: 'cola' }],
            packages: [{ id: 'box' }],
        },
    });
    await expect(
        readItemsNow(scope, { ids: ['box', 'soup', 'gone'] }),
    ).resolves.toEqual({
        dishes: [{ id: 'soup' }],
        packages: [{ id: 'box' }],
    });
});
