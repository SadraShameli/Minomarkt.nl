import { ProblemCode } from '@minomarkt/shared/problems';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/api/menu/now/route';

const { readItemsNow, readMenuNow } = vi.hoisted(() => ({
    readItemsNow: vi.fn(),
    readMenuNow: vi.fn(),
}));

vi.mock('~/server/shop', () => ({ readItemsNow, readMenuNow }));

const NOTHING = { dishes: [], packages: [] };

function ask(question: string): Promise<Response> {
    return GET(
        new NextRequest(`https://shop.example.test/api/menu/now${question}`),
    );
}

beforeEach(() => {
    readItemsNow.mockReset().mockResolvedValue(NOTHING);
    readMenuNow.mockReset().mockResolvedValue(NOTHING);
});

describe('price and stock now', () => {
    it('are asked for the dishes in the address and never kept', async () => {
        const response = await ask('?ids=kapsalon,feest');
        expect(readItemsNow).toHaveBeenCalledExactlyOnceWith([
            'kapsalon',
            'feest',
        ]);
        expect(response.headers.get('cache-control')).toBe('no-store');
        await expect(response.json()).resolves.toEqual(NOTHING);
    });

    it('are asked for the whole menu without an address of a dish', async () => {
        const response = await ask('');
        expect(readMenuNow).toHaveBeenCalledOnce();
        expect(readItemsNow).not.toHaveBeenCalled();
        expect(response.headers.get('cache-control')).toBe('no-store');
    });

    it('are not asked with an empty list', async () => {
        expect((await ask('?ids=')).status).toBe(400);
        expect(readItemsNow).not.toHaveBeenCalled();
        expect(readMenuNow).not.toHaveBeenCalled();
    });

    it('say it when the shop is silent', async () => {
        readItemsNow.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        const response = await ask('?ids=kapsalon');
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toBe('no-store');
    });
});
