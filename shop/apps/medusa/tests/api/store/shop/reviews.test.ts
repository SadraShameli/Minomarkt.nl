import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '../../../../src/api/store/shop/reviews/route.ts';
import { readProblem } from '../../../../src/lib/problem.ts';

const { readCustomer, run } = vi.hoisted(() => ({
    readCustomer: vi.fn(),
    run: vi.fn(),
}));

vi.mock('../../../../src/lib/person-key.ts', () => ({
    personKeys: () => ({ emailKey: 'invented-key' }),
}));
vi.mock(
    '../../../../src/modules/people/access/require-customer.ts',
    () => ({ readCustomer }),
);
vi.mock('../../../../src/workflows/menu/send-review.ts', () => ({
    sendReview: () => ({ run }),
}));

const REVIEW = { dishId: 'dish', stars: 5, text: 'Heerlijk.', trap: '' };
const GUEST = {
    ...REVIEW,
    email: 'gast@example.test',
    name: 'Verzonnen Gast',
};

function post(body: object): Promise<unknown> {
    const json = vi.fn();
    const response = { status: () => ({ json }) } as unknown as MedusaResponse;
    return POST({ body } as MedusaRequest, response).catch(
        (error: unknown) => error,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('a review', () => {
    it('is of the customer who is signed in', async () => {
        readCustomer.mockResolvedValue({ customerId: 'cus_1' });
        await post(REVIEW);
        expect(run).toHaveBeenCalledWith({
            input: expect.objectContaining({
                actor: { customerId: 'cus_1', kind: ActorKind.Customer },
            }),
        });
    });

    it('is of a guest when the session ended elsewhere', async () => {
        readCustomer.mockResolvedValue(null);
        await post(GUEST);
        expect(run).toHaveBeenCalledWith({
            input: expect.objectContaining({
                actor: expect.objectContaining({ kind: ActorKind.Guest }),
            }),
        });
    });

    it('then asks for name and address, so the form can show them', async () => {
        readCustomer.mockResolvedValue(null);
        expect(readProblem(await post(REVIEW))).toEqual({
            code: ProblemCode.DetailsMissing,
            values: {
                fields: [
                    { fault: DetailFault.Required, field: 'name' },
                    { fault: DetailFault.Required, field: 'email' },
                ],
            },
        });
        expect(run).not.toHaveBeenCalled();
    });
});
