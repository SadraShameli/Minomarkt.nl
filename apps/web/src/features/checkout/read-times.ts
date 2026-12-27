'use server';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';

import { readCartId } from '~/features/cart/server/cart-cookie';
import { readPickup } from '~/server/shop';

export async function readTimes(): Promise<PickupForCart | Refusal> {
    const cartId = await readCartId();
    return cartId === null
        ? { code: ProblemCode.CartEmpty, values: {} }
        : readPickup(cartId);
}
