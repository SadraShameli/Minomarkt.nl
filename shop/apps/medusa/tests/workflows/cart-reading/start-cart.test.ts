import type { MedusaContainer } from '@medusajs/framework/types';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { beforeEach, expect, it, vi } from 'vitest';

import { throwProblem } from '../../../src/lib/problem.ts';
import { startCart } from '../../../src/workflows/cart-reading/start-cart.ts';

const { findCartOfAccount, keep, run } = vi.hoisted(() => ({
    findCartOfAccount: vi.fn(),
    keep: vi.fn(),
    run: vi.fn(),
}));

vi.mock('../../../src/workflows/cart/join-carts.ts', () => ({
    findCartOfAccount,
}));
vi.mock('../../../src/workflows/cart/keep-cart.ts', () => ({
    keepCart: () => ({ run: keep }),
}));
vi.mock('../../../src/workflows/cart/make-cart.ts', () => ({
    makeCart: () => ({ run }),
}));

const CUSTOMER: Actor = { customerId: 'cus_1', kind: 'customer' };

function start(actor: Actor): Promise<string> {
    return startCart({} as MedusaContainer, {
        actor,
        channel: 'site',
        key: 'invented-key-1',
    });
}

beforeEach(() => {
    vi.resetAllMocks();
    run.mockResolvedValue({ result: { cartId: 'cart_new' } });
});

it('gives a customer the open cart of the account', async () => {
    findCartOfAccount.mockResolvedValue('cart_account');
    expect(await start(CUSTOMER)).toBe('cart_account');
    expect(run).not.toHaveBeenCalled();
    expect(keep).toHaveBeenCalledExactlyOnceWith({
        input: {
            actor: CUSTOMER,
            cartId: 'cart_account',
            channel: 'site',
            key: 'invented-key-1-kept',
        },
    });
});

it('makes a cart when the clean-up was just before', async () => {
    findCartOfAccount.mockResolvedValue('cart_account');
    keep.mockImplementation(async () => throwProblem('not_found', {}));
    expect(await start(CUSTOMER)).toBe('cart_new');
});

it('makes a cart for a customer without one', async () => {
    findCartOfAccount.mockResolvedValue(null);
    expect(await start(CUSTOMER)).toBe('cart_new');
});

it('makes a cart for a guest', async () => {
    expect(await start({ kind: 'guest' })).toBe('cart_new');
    expect(findCartOfAccount).not.toHaveBeenCalled();
});
