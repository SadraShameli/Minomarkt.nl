import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { ShopPart } from '@minomarkt/shared/shapes/shop-check';
import { expect, it, vi } from 'vitest';

import { GET } from '../../../../src/api/internal/check/route.ts';
import { findRule } from '../../../../src/api/rules/index.ts';
import { Access } from '../../../../src/api/rules/types.ts';

const STATE = { parts: { menu: 'good' }, shop: 'good' };

const { readShopState } = vi.hoisted(() => ({ readShopState: vi.fn() }));

vi.mock('../../../../src/workflows/running/read-shop-state.ts', () => ({
    readShopState,
}));

async function ask(query: object) {
    const response = { json: vi.fn(), set: vi.fn().mockReturnThis() };
    readShopState.mockReset().mockResolvedValue(STATE);
    await GET(
        { query } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
    );
    return response;
}

it('answers the state of the shop and is never kept', async () => {
    const response = await ask({});
    expect(readShopState).toHaveBeenCalledWith(
        undefined,
        Object.values(ShopPart),
    );
    expect(response.set).toHaveBeenCalledWith('cache-control', 'no-store');
    expect(response.json).toHaveBeenCalledWith(STATE);
});

it('looks only at the parts that are asked', async () => {
    await ask({ parts: 'orders,mollie' });
    expect(readShopState).toHaveBeenCalledWith(undefined, [
        ShopPart.Orders,
        ShopPart.Mollie,
    ]);
    for (const parts of ['', 'order', 'orders,']) {
        await expect(ask({ parts })).rejects.toMatchObject({
            code: 'shop:details_missing',
        });
    }
});

it('is open only for the site', () => {
    expect(findRule('GET', '/internal/check')?.role).toBe(Access.Site);
});
