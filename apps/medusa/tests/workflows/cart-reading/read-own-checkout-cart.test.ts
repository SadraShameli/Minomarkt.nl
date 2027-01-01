import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '~/lib/problem';
import { readOwnCheckoutCart } from '~/workflows/cart-reading/read-cart-view';
import { NEW_NOTES } from '~/workflows/cart/read-cart';

const { readOpenOrder, readWholeCart } = vi.hoisted(() => ({
    readOpenOrder: vi.fn(),
    readWholeCart: vi.fn(),
}));

vi.mock('~/modules/system/settings/read', () => ({ readSettings: vi.fn() }));
vi.mock('~/workflows/cart/apply-remembered', () => ({
    readWelcomeCode: async () => null,
}));
vi.mock('~/workflows/cart-reading/menu-for-extras', () => ({
    readMenuForExtras: async () => ({ categories: [], dishes: [] }),
}));
vi.mock('~/workflows/cart-reading/open-order', () => ({ readOpenOrder }));
vi.mock('~/workflows/cart-reading/read-whole-cart', () => ({ readWholeCart }));

const ORDERED = { address: '/bestelling/1/invented-key/' };
const CART = { id: 'cart_1', lines: [], notes: NEW_NOTES };
const OF_ACCOUNT = { ...CART, customer: { email: null, id: 'cus_1' } };
const OF_GUEST = { ...CART, customer: null };

function problemFor(customerId: string | null) {
    return readOwnCheckoutCart(
        {} as MedusaContainer,
        { cartId: 'cart_1', customerId },
        'nl',
    ).then(
        () => null,
        (error: unknown) => readProblem(error),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    readOpenOrder.mockImplementation(async () =>
        throwProblem(ProblemCode.CartAlreadyOrdered, ORDERED),
    );
});

it.each([null, 'cus_2'])(
    'never tells %s what became of the cart of an account',
    async (customerId) => {
        const coming = Promise.withResolvers<typeof OF_ACCOUNT>();
        readWholeCart.mockImplementation(
            async (_scope, _id, check: (cart: typeof OF_ACCOUNT) => void) => {
                const cart = await coming.promise;
                check(cart);
                return cart;
            },
        );
        const asking = problemFor(customerId);
        await vi.waitFor(() => {
            expect(readOpenOrder).toHaveBeenCalledOnce();
        });
        coming.resolve(OF_ACCOUNT);
        expect(await asking).toEqual({
            code: ProblemCode.NotFound,
            values: {},
        });
    },
);

it.each([
    ['its customer', OF_ACCOUNT, 'cus_1'],
    ['a guest with the cart of a guest', OF_GUEST, null],
    ['a customer with the cart of a guest', OF_GUEST, 'cus_2'],
])('tells %s that it was ordered', async (_name, cart, customerId) => {
    readWholeCart.mockImplementation(
        async (_scope, _id, check: (read: typeof cart) => void) => {
            check(cart);
            return cart;
        },
    );
    expect(await problemFor(customerId)).toEqual({
        code: ProblemCode.CartAlreadyOrdered,
        values: ORDERED,
    });
});
