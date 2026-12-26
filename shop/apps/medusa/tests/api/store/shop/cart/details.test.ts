import type { MedusaResponse } from '@medusajs/framework/http';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../../../../../src/api/store/shop/cart/[id]/details/route.ts';
import type { VisitorRequest } from '../../../../../src/api/store/shop/visitor.ts';
import { readProblem } from '../../../../../src/lib/problem.ts';

const { readCustomer, run } = vi.hoisted(() => ({
    readCustomer: vi.fn(),
    run: vi.fn(),
}));

vi.mock(
    '../../../../../src/modules/people/access/require-customer.ts',
    () => ({ readCustomer }),
);
vi.mock('../../../../../src/workflows/cart/set-details.ts', () => ({
    setDetails: () => ({ run }),
}));
vi.mock(
    '../../../../../src/workflows/cart-reading/read-cart-view.ts',
    () => ({ readCartView: async () => ({ mark: 'invented' }) }),
);
vi.mock('../../../../../src/workflows/checkout/own-cart.ts', () => ({
    requireOwnCart: vi.fn(),
}));

const json = vi.fn();
const response = { set: () => ({ json }) } as unknown as MedusaResponse;

function send(details: object) {
    const request = {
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
    readCustomer.mockResolvedValue(null);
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
        readCustomer.mockResolvedValue({ customerId: 'cus_1' });
        await send({ email: 'other@example.test', firstName: 'Sam' });
        expect(run.mock.calls[0]?.[0].input).toMatchObject({
            actor: { customerId: 'cus_1', kind: 'customer' },
            details: { email: 'account@example.test', firstName: 'Sam' },
        });
    });

    it('names the field that is too long as the site knows it', async () => {
        const problem = await send({ firstName: 'x'.repeat(101) }).catch(
            readProblem,
        );
        expect(problem).toEqual({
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
