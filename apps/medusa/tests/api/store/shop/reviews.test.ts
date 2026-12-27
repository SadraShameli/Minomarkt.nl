import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from '~/api/store/shop/reviews/route';
import { readProblem } from '~/lib/problem';

const { readDishReviews, run } = vi.hoisted(() => ({
    readDishReviews: vi.fn(),
    run: vi.fn(),
}));

vi.mock('~/lib/person-key', () => ({
    personKeys: () => ({ emailKey: 'invented-key' }),
}));
vi.mock('~/workflows/menu/read-dish-reviews', () => ({ readDishReviews }));
vi.mock('~/workflows/menu/send-review', () => ({
    sendReview: () => ({ run }),
}));

const REVIEW = { dishId: 'dish', stars: 5, text: 'Heerlijk.', trap: '' };
const GUEST = {
    ...REVIEW,
    email: 'gast@example.test',
    name: 'Verzonnen Gast',
};

function post(body: object, customerId?: string): Promise<unknown> {
    const json = vi.fn();
    const response = { status: () => ({ json }) } as unknown as MedusaResponse;
    const request = {
        auth_context: customerId ? { actor_id: customerId } : undefined,
        body,
    } as unknown as MedusaRequest;
    return POST(request, response).catch((error: unknown) => error);
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('the reviews of a dish', () => {
    function get(query: object, json = vi.fn()): Promise<unknown> {
        return GET(
            { query, scope: {} } as unknown as MedusaRequest,
            { json } as unknown as MedusaResponse,
        ).catch((error: unknown) => error);
    }

    it('are asked by its id', async () => {
        const json = vi.fn();
        readDishReviews.mockResolvedValue({ reviews: [] });
        await get({ dish: 'prod_1' }, json);
        expect(readDishReviews).toHaveBeenCalledWith({}, 'prod_1');
        expect(json).toHaveBeenCalledWith({ reviews: [] });
    });

    it('are not found without an id', async () => {
        expect(readProblem(await get({}))).toEqual({
            code: ProblemCode.NotFound,
            values: {},
        });
        expect(readDishReviews).not.toHaveBeenCalled();
    });
});

describe('a review', () => {
    it('is of the customer who is signed in', async () => {
        await post(REVIEW, 'cus_1');
        expect(run).toHaveBeenCalledWith({
            input: expect.objectContaining({
                actor: { customerId: 'cus_1', kind: ActorKind.Customer },
            }) as unknown,
        });
    });

    it('is of a guest without a customer', async () => {
        await post(GUEST);
        expect(run).toHaveBeenCalledWith({
            input: expect.objectContaining({
                actor: expect.objectContaining({
                    kind: ActorKind.Guest,
                }) as unknown,
            }) as unknown,
        });
    });

    it('asks a guest for name and address, so the form can show them', async () => {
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
