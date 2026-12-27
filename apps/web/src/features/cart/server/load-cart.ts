import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import { cache } from 'react';

import type { CartAnswer } from '~/features/cart/cart-answer';
import { readCart, readCheckoutCart } from '~/server/shop';

import { readCartAfterVisit } from './apply-visit';
import { type CartOfVisitor, readCartOfVisitor } from './cart-cookie';

export interface LoadedCheckout {
    readonly loaded: CartAnswer;
    readonly pickup: PickupForCart | null;
}

const NO_CART: CartAnswer = { kept: null, problem: null };

function loadedFrom(
    { keptUntil }: CartOfVisitor,
    cart: CartView | Refusal,
): CartAnswer {
    if (!isProblem(cart)) {
        return { kept: { cart, keptUntil }, problem: null };
    }
    switch (cart.code) {
        case ProblemCode.NotFound: {
            return NO_CART;
        }
        case ProblemCode.CartAlreadyOrdered: {
            return { kept: null, problem: cart };
        }
        default: {
            return { kept: undefined, problem: cart };
        }
    }
}

export const loadCart = cache(async (): Promise<CartAnswer> => {
    const visitor = await readCartOfVisitor();
    return visitor === null
        ? NO_CART
        : loadedFrom(
              visitor,
              (await readCartAfterVisit(visitor.id)) ??
                  (await readCart(visitor.id)),
          );
});

export async function loadCheckout(): Promise<LoadedCheckout> {
    const visitor = await readCartOfVisitor();
    if (visitor === null) {
        return { loaded: NO_CART, pickup: null };
    }
    await readCartAfterVisit(visitor.id);
    const answer = await readCheckoutCart(visitor.id);
    return isProblem(answer)
        ? { loaded: loadedFrom(visitor, answer), pickup: null }
        : { loaded: loadedFrom(visitor, answer.cart), pickup: answer.pickup };
}
