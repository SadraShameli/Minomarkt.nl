import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { askAgainItems } from '~/features/order-again/ask-again';
import { createQueryClient } from '~/lib/query/query-client';

const ask = vi.fn<typeof fetch>();
const asking = {
    client: createQueryClient(),
    signal: new AbortController().signal,
};

const sent = () => {
    const [address, init] = ask.mock.lastCall ?? [];
    const headers = new Headers(init?.headers);
    return {
        address,
        key: headers.get('x-order-key'),
        person: headers.get('x-page-person'),
    };
};

beforeEach(() => {
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(() =>
        Promise.resolve(Response.json({ items: [] })),
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it('says for whom it asks an own order', async () => {
    await askAgainItems({ key: null, number: '1042' }, 'cus_1', asking);
    expect(sent()).toEqual({
        address: '/api/orders/1042/again',
        key: null,
        person: 'cus_1',
    });
});

it('never puts the key of an order in the address', async () => {
    await askAgainItems({ key: 'a-key', number: '1042' }, null, asking);
    expect(sent()).toEqual({
        address: '/api/orders/1042/again',
        key: 'a-key',
        person: null,
    });
});
