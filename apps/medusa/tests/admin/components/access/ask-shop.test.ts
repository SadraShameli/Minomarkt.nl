import { beforeEach, describe, expect, it, vi } from 'vitest';

import { askShop } from '~/admin/components/access/ask-shop';

const ask = vi.fn<typeof fetch>();
const BOARD = '/admin/shop/board';

function sentHeaders(): Headers {
    return new Headers(ask.mock.calls[0]?.[1]?.headers);
}

beforeEach(() => {
    vi.resetAllMocks();
    ask.mockImplementation(async () => Response.json({}));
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

    it.each([
        [
            '502 of the proxy',
            () => new Response('Bad gateway', { status: 502 }),
        ],
        [
            'an answer that breaks off',
            () =>
                new Response(
                    new ReadableStream({
                        start: (stream) => stream.error(new TypeError('cut')),
                    }),
                ),
        ],
    ])('takes %s for no answer', async (_what, answer) => {
        ask.mockResolvedValue(answer());
        await expect(askShop(BOARD, { body: {} })).rejects.toThrow();
    });
});
