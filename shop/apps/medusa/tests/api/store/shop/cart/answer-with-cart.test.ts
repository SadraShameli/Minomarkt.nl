import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AddDishInput } from '@minomarkt/shared/shapes/cart';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { changeCart } from '../../../../../src/api/store/shop/cart/answer-with-cart.ts';
import type { VisitorRequest } from '../../../../../src/api/store/shop/visitor.ts';
import { readProblem, throwProblem } from '../../../../../src/lib/problem.ts';

const { readCartView, requireOwnCart } = vi.hoisted(() => ({
    readCartView: vi.fn(),
    requireOwnCart: vi.fn(),
}));

vi.mock('../../../../../src/workflows/cart/write-notes.ts', () => ({
    readNotes: async () => ({ discountOrder: ['ZOMER'] }),
}));
vi.mock(
    '../../../../../src/workflows/cart-reading/read-cart-view.ts',
    () => ({ readCartView }),
);
vi.mock('../../../../../src/workflows/checkout/own-cart.ts', () => ({
    requireOwnCart,
}));

const CART = { mark: 'invented' };
const WISH = {
    choices: [],
    dishId: 'toast',
    key: 'invented-key-1',
    pieces: 1,
};

const json = vi.fn();
const status = vi.fn(() => ({ json }));
const response = { json, set: vi.fn(), status } as unknown as MedusaResponse;
const start = vi.fn();

function send(body: object, customerId?: string): Promise<unknown> {
    const request = {
        auth_context: customerId ? { actor_id: customerId } : undefined,
        body,
        params: { id: 'cart_1' },
        scope: {},
    } as unknown as VisitorRequest;
    return changeCart(request, response, AddDishInput, {}, start).catch(
        (error: unknown) => error,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    readCartView.mockReset().mockResolvedValue(CART);
    requireOwnCart.mockReset();
    start.mockReset();
});

describe('a change of the cart', () => {
    it('answers with the cart, and with the coupons of before', async () => {
        await send(WISH);
        expect(json).toHaveBeenCalledWith(CART);
        expect(readCartView).toHaveBeenCalledWith({}, 'cart_1', ['ZOMER']);
    });

    it('takes person, cart and channel never from the body', async () => {
        await send(
            {
                ...WISH,
                actor: { kind: 'system' },
                cartId: 'cart_2',
                channel: 'dashboard',
            },
            'cus_1',
        );
        expect(start).toHaveBeenCalledWith({
            ...WISH,
            actor: { customerId: 'cus_1', kind: 'customer' },
            cartId: 'cart_1',
            channel: 'site',
        });
    });

    it('sends the present cart with a refusal', async () => {
        const values = { maximum: 100 };
        start.mockImplementation(async () =>
            throwProblem(ProblemCode.TooManyItems, values),
        );
        await send(WISH);
        expect(status).toHaveBeenCalledWith(409);
        expect(json).toHaveBeenCalledWith({
            cart: CART,
            code: ProblemCode.TooManyItems,
            values,
        });
    });

    it('sends only the address when the order was received', async () => {
        const ordered = async () =>
            throwProblem(ProblemCode.CartAlreadyOrdered, { address: '/order' });
        start.mockImplementation(ordered);
        readCartView.mockImplementation(ordered);
        expect(readProblem(await send(WISH))).toEqual({
            code: ProblemCode.CartAlreadyOrdered,
            values: { address: '/order' },
        });
        expect(json).not.toHaveBeenCalled();
    });

    it('hides a cart of somebody else', async () => {
        requireOwnCart.mockImplementation(async () =>
            throwProblem(ProblemCode.NotFound, {}),
        );
        expect(readProblem(await send(WISH))?.code).toBe(ProblemCode.NotFound);
        expect(start).not.toHaveBeenCalled();
        expect(readCartView).not.toHaveBeenCalled();
    });

    it('leaves an unknown error to the error handler', async () => {
        const fault = new Error('The database is gone.');
        start.mockRejectedValue(fault);
        expect(await send(WISH)).toBe(fault);
        expect(json).not.toHaveBeenCalled();
    });
});
