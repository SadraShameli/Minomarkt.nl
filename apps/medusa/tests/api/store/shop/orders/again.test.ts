import type { MedusaResponse } from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import { Locale } from '@minomarkt/shared/values/locale';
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
    readonly locale?: Locale;
}

async function click({
    cartId,
    customerId,
    key = 'invented-press-1',
    number = '1001',
    locale = Locale.Dutch,
}: Click = {}): Promise<unknown> {
    const json = vi.fn();
    const response = { json, set: () => response };
    const request = {
        auth_context: customerId && { actor_id: customerId },
        body: { cartId: cartId ?? null, fromLink: false, key },
        locale,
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
    orderAgain.mockImplementation(
        async (
            _scope: unknown,
            { input, language }: { input: { key: string }; language: Locale },
        ) => ({ key: input.key, language }),
    );
});

describe('ordering again', () => {
    it.each<[string, Click, Click]>([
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
        'reuses the action key for %s and reads the language again',
        async (_, first, second) => {
            await click(first);
            expect(await click({ ...second, locale: Locale.Persian })).toEqual({
                key: 'invented-press-1',
                language: Locale.Persian,
            });
            expect(orderAgain).toHaveBeenCalledTimes(2);
        },
    );

    it.each([
        ['guest', {}, { key: 'invented-press-2' }],
        [
            'cart',
            { cartId: 'cart_1' },
            { cartId: 'cart_2', key: 'invented-press-2' },
        ],
        ['order', {}, { number: '1002', key: 'invented-press-2' }],
    ])('never gives it to another %s', async (_, first, second) => {
        const answer = await click(first);
        expect(await click(second)).not.toEqual(answer);
        expect(orderAgain).toHaveBeenCalledTimes(2);
    });
});
