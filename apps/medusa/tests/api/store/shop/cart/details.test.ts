import type { MedusaResponse } from '@medusajs/framework/http';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/api/store/shop/cart/[id]/details/route';
import type { VisitorRequest } from '~/api/store/shop/visitor';

const { run } = vi.hoisted(() => ({
    run: vi.fn<(options: { input: unknown }) => unknown>(),
}));

vi.mock('~/workflows/cart/write-notes', () => ({
    readNotes: async () => ({ discountOrder: [] }),
}));
vi.mock('~/workflows/cart/set-details', () => ({
    setDetails: () => ({ run }),
}));
vi.mock('~/workflows/cart-reading/read-cart-view', () => ({
    readCartView: async () => ({ mark: 'invented' }),
}));
vi.mock('~/workflows/checkout/own-cart', () => ({
    requireOwnCart: vi.fn(),
}));

const json = vi.fn();
const status = vi.fn(() => ({ json }));
const response = {
    json,
    set: vi.fn(),
    status,
} as unknown as MedusaResponse;

function send(details: object, customerId?: string) {
    const request = {
        auth_context: customerId && { actor_id: customerId },
        body: { details, key: 'invented-key-1' },
        params: { id: 'cart_1' },
        scope: {
            resolve: () => ({
                retrieveCustomer: async () => ({
                    email: 'account@example.test',
                }),
            }),
        },
    } as unknown as VisitorRequest;
    return POST(request, response);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('saving the details', () => {
    it('keeps what a guest typed', async () => {
        await send({ email: 'gast@example.test' });
        expect(run).toHaveBeenCalledWith({
            input: {
                actor: { kind: 'guest' },
                cartId: 'cart_1',
                channel: 'site',
                details: { email: 'gast@example.test' },
                key: 'invented-key-1',
            },
        });
        expect(json).toHaveBeenCalledWith({ mark: 'invented' });
    });

    it('takes the address of the account of a customer', async () => {
        await send({ email: 'other@example.test', firstName: 'Sam' }, 'cus_1');
        expect(run.mock.calls[0]?.[0].input).toMatchObject({
            actor: { customerId: 'cus_1', kind: 'customer' },
            details: { email: 'account@example.test', firstName: 'Sam' },
        });
    });

    it('names the field that is too long, with the present cart', async () => {
        await send({ firstName: 'x'.repeat(101) });
        expect(status).toHaveBeenCalledWith(409);
        expect(json).toHaveBeenCalledExactlyOnceWith({
            cart: { mark: 'invented' },
            code: ProblemCode.DetailsMissing,
            values: {
                fields: [
                    {
                        fault: DetailFault.TooLong,
                        field: 'firstName',
                        maximum: 100,
                    },
                ],
            },
        });
        expect(run).not.toHaveBeenCalled();
    });
});
