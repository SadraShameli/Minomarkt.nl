import type { MedusaContainer } from '@medusajs/framework/types';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { MakeCartInput } from '@minomarkt/shared/shapes/cart';
import { ActorKind } from '@minomarkt/shared/values/people';

import { findCartOfAccount } from '../cart/join-carts.ts';
import { makeCart } from '../cart/make-cart.ts';

export async function startCart(
    scope: MedusaContainer,
    input: MakeCartInput,
): Promise<Id> {
    const { actor } = input;
    const known =
        actor.kind === ActorKind.Customer
            ? await findCartOfAccount(scope, actor.customerId)
            : null;
    if (known !== null) {
        return known;
    }
    const { result } = await makeCart(scope).run({ input });
    return result.cartId;
}
