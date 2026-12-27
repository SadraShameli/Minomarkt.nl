import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { MakeCartInput } from '@minomarkt/shared/shapes/cart';
import { ActorKind } from '@minomarkt/shared/values/people';

import { readProblem } from '~/lib/problem';
import { findCartOfAccount } from '~/workflows/cart/join-carts';
import { keepCart } from '~/workflows/cart/keep-cart';
import { makeCart } from '~/workflows/cart/make-cart';

async function isKept(
    scope: MedusaContainer,
    cartId: Id,
    { key, ...input }: MakeCartInput,
): Promise<boolean> {
    try {
        await keepCart(scope).run({
            input: { ...input, cartId, key: `${key}-kept` },
        });
        return true;
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return false;
    }
}

export async function startCart(
    scope: MedusaContainer,
    input: MakeCartInput,
): Promise<Id> {
    const { actor } = input;
    const known =
        actor.kind === ActorKind.Customer
            ? await findCartOfAccount(scope, actor.customerId)
            : null;
    if (known !== null && (await isKept(scope, known, input))) {
        return known;
    }
    const { result } = await makeCart(scope).run({ input });
    return result.cartId;
}
