import { ProblemCode } from '@minomarkt/shared/problems';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/api/menu/now/route';

const { readMenuNow } = vi.hoisted(() => ({ readMenuNow: vi.fn() }));

vi.mock('~/server/shop', () => ({ readMenuNow }));

const NOTHING = { dishes: [], packages: [] };

function ask(question: string): Promise<Response> {
    return GET(
        new NextRequest(`https://shop.example.test/api/menu/now${question}`),
    );
}

beforeEach(() => {
    readMenuNow.mockReset().mockResolvedValue(NOTHING);
});

describe('price and stock now', () => {
    it('are asked for the dishes in the address and never kept', async () => {
        const response = await ask('?ids=kapsalon,feest');
        expect(readMenuNow).toHaveBeenCalledExactlyOnceWith([
            'kapsalon',
            'feest',
        ]);
        expect(response.headers.get('cache-control')).toBe('no-store');
        await expect(response.json()).resolves.toEqual(NOTHING);
    });

    it.each(['', '?ids='])('are not asked with %j', async (question) => {
        const response = await ask(question);
        expect(response.status).toBe(400);
        expect(readMenuNow).not.toHaveBeenCalled();
    });

    it('say it when the shop is silent', async () => {
        readMenuNow.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        const response = await ask('?ids=kapsalon');
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toBe('no-store');
    });
});
