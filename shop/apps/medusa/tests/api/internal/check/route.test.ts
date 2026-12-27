import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { expect, it, vi } from 'vitest';

import { GET } from '~/api/internal/check/route';
import { findRule } from '~/api/rules/index';
import { Access } from '~/api/rules/types';

const STATE = { parts: { menu: 'good' }, shop: 'good' };

vi.mock('~/workflows/running/read-shop-state', () => ({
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
