import { beforeEach, describe, expect, it, vi } from 'vitest';

import { askShop } from '../../../../src/admin/components/access/ask-shop.ts';

const ask = vi.fn<typeof fetch>();
const BOARD = '/admin/shop/board';

function sentHeaders(): Headers {
    return new Headers(ask.mock.calls[0]?.[1]?.headers);
}

beforeEach(() => {
    vi.resetAllMocks();
    ask.mockResolvedValue(Response.json({}));
    vi.stubGlobal('fetch', ask);
});

describe('askShop', () => {
    it('marks only a refresh that the page makes by itself', async () => {
        await askShop(BOARD, { isOwnRefresh: true });
        expect(sentHeaders().get('x-own-refresh')).toBe('1');
        ask.mockClear();
        await askShop(BOARD);
        expect(sentHeaders().has('x-own-refresh')).toBe(false);
    });

    it('sends the kind of a body only with a body', async () => {
        await askShop(BOARD, { body: { all: true } });
        expect(sentHeaders().get('content-type')).toBe('application/json');
        ask.mockClear();
        await askShop(BOARD);
        expect(sentHeaders().has('content-type')).toBe(false);
    });
});
