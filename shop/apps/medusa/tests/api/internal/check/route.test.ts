import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { expect, it, vi } from 'vitest';

import { GET } from '../../../../src/api/internal/check/route.ts';
import { findRule } from '../../../../src/api/rules/index.ts';
import { Access } from '../../../../src/api/rules/types.ts';

const STATE = { parts: { menu: 'good' }, shop: 'good' };

vi.mock('../../../../src/workflows/running/read-shop-state.ts', () => ({
    readShopState: async () => STATE,
}));

it('answers the state of the shop and is never kept', async () => {
    const response = { json: vi.fn(), set: vi.fn().mockReturnThis() };
    await GET({} as MedusaRequest, response as unknown as MedusaResponse);
    expect(response.set).toHaveBeenCalledWith('cache-control', 'no-store');
    expect(response.json).toHaveBeenCalledWith(STATE);
});

it('is open only for the site', () => {
    expect(findRule('GET', '/internal/check')?.role).toBe(Access.Site);
});
