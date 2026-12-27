import type { MedusaResponse } from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/api/store/shop/orders/[id]/again/route';
import type { VisitorRequest } from '~/api/store/shop/visitor';

const { orderAgain } = vi.hoisted(() => ({ orderAgain: vi.fn() }));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/workflows/account/order-again', () => ({ orderAgain }));

const kept = new Map<string, unknown>();
const services: Readonly<Record<string, object>> = {
    [Modules.CACHING]: {
        get: async ({ key }: { key: string }) => kept.get(key) ?? null,
        set: async ({ data, key }: { data: unknown; key: string }) => {
            kept.set(key, data);
        },
    },
    [Modules.LOCKING]: {
        execute: (_key: string, work: () => Promise<unknown>) => work(),
    },
};

interface Click {
    readonly cartId?: string;
    readonly customerId?: string;
    readonly key?: string;
    readonly number?: string;
}

async function click({
    cartId,
    customerId,
    key = 'invented-press-1',
    number = '1001',
}: Click = {}): Promise<unknown> {
    const json = vi.fn();
    const response = { json, set: () => response };
    const request = {
        auth_context: customerId && { actor_id: customerId },
        body: { cartId: cartId ?? null, fromLink: false, key },
        params: { id: number },
        query: {},
        scope: { resolve: (name: string) => services[name] },
    } as unknown as VisitorRequest;
    await POST(request, response as unknown as MedusaResponse);
    return json.mock.calls[0]?.[0];
}

beforeEach(() => {
    kept.clear();
    orderAgain.mockReset();
    orderAgain.mockImplementation(async () => ({
        cart: `cart_${orderAgain.mock.calls.length}`,
    }));
});

describe('ordering again', () => {
    it.each([
        ['the same press', {}, {}],
        [
            'the same cart',
            { cartId: 'cart_1' },
            { cartId: 'cart_1', key: 'invented-press-2' },
        ],
        [
            'the same account',
            { customerId: 'cus_1' },
            { customerId: 'cus_1', key: 'invented-press-2' },
        ],
    ])(
        'gives a second click from %s the first answer',
        async (_, ...clicks) => {
            const [first, second] = clicks;
            const answer = await click(first);
            expect(await click(second)).toEqual(answer);
            expect(orderAgain).toHaveBeenCalledOnce();
        },
    );

    it.each([
        ['guest', {}, { key: 'invented-press-2' }],
        ['cart', { cartId: 'cart_1' }, { cartId: 'cart_2' }],
        ['order', {}, { number: '1002' }],
    ])('never gives it to another %s', async (_, first, second) => {
        const answer = await click(first);
        expect(await click(second)).not.toEqual(answer);
        expect(orderAgain).toHaveBeenCalledTimes(2);
    });
});
