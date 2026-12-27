import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { readProblem } from '~/lib/problem';
import { requireOwnCart } from '~/workflows/checkout/own-cart';

const ACCOUNT = { has_account: true, id: 'cus_1' };

function check(cart: object | null, customerId: string | null) {
    const scope = {
        resolve: () => ({
            graph: async () => ({ data: cart === null ? [] : [cart] }),
        }),
    } as unknown as MedusaContainer;
    return requireOwnCart(scope, { cartId: 'cart_1', customerId }).then(
        () => 'own',
        (error: unknown) => readProblem(error)?.code,
    );
}

describe('whose cart it is', () => {
    it.each([
        ['a guest', { customer: null }, null],
        [
            'a known guest',
            { customer: { ...ACCOUNT, has_account: false } },
            null,
        ],
        ['its customer', { customer: ACCOUNT }, 'cus_1'],
    ])('is open for %s', async (_name, cart, customerId) => {
        expect(await check(cart, customerId)).toBe('own');
    });

    it.each([
        ['is not there', null, 'cus_1'],
        ['is of an account, for a guest', { customer: ACCOUNT }, null],
        ['is of another account', { customer: ACCOUNT }, 'cus_2'],
    ])('gives the same answer when it %s', async (_name, cart, id) => {
        expect(await check(cart, id)).toBe(ProblemCode.NotFound);
    });
});
