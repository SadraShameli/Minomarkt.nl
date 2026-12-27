import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { cache } from 'react';

import type { CartAnswer } from '~/features/cart/cart-answer';
import { readCart } from '~/server/shop';

import { readCartAfterVisit } from './apply-visit';
import { readCartOfVisitor } from './cart-cookie';

export const loadCart = cache(async (): Promise<CartAnswer> => {
    const visitor = await readCartOfVisitor();
    if (visitor === null) {
        return { kept: null, problem: null };
    }
    const cart =
        (await readCartAfterVisit(visitor.id)) ?? (await readCart(visitor.id));
    if (!isProblem(cart)) {
        return {
            kept: { cart, keptUntil: visitor.keptUntil },
            problem: null,
        };
    }
    switch (cart.code) {
        case ProblemCode.NotFound: {
            return { kept: null, problem: null };
        }
        case ProblemCode.CartAlreadyOrdered: {
            return { kept: null, problem: cart };
        }
        default: {
            return { kept: undefined, problem: cart };
        }
    }
});
