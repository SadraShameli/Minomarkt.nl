import type { MedusaContainer } from '@medusajs/framework/types';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { beforeEach, expect, it, vi } from 'vitest';

import { startCart } from '../../../src/workflows/cart-reading/start-cart.ts';

const { findCartOfAccount, run } = vi.hoisted(() => ({
    findCartOfAccount: vi.fn(),
    run: vi.fn(),
}));

vi.mock('../../../src/workflows/cart/join-carts.ts', () => ({
    findCartOfAccount,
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
});

it('makes a cart for a customer without one', async () => {
    findCartOfAccount.mockResolvedValue(null);
    expect(await start(CUSTOMER)).toBe('cart_new');
});

it('makes a cart for a guest', async () => {
    expect(await start({ kind: 'guest' })).toBe('cart_new');
    expect(findCartOfAccount).not.toHaveBeenCalled();
});
