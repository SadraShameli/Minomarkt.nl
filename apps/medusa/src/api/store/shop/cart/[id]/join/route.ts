import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { type CartAnswer, JoinCartsInput } from '@minomarkt/shared/shapes/cart';

import { readInput } from '~/api/read-input';
import {
    answerWithCart,
    fromVisitor,
    requireCartOfVisitor,
} from '~/api/store/shop/cart/answer-with-cart';
import { fieldsOf, languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { readCartView } from '~/workflows/cart-reading/read-cart-view';
import { findCartOfAccount, joinCarts } from '~/workflows/cart/join-carts';
import { readNotes } from '~/workflows/cart/write-notes';

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<CartAnswer | Refusal>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const [{ customerId }, guestCartId] = await Promise.all([
        requireCustomer(scope, auth_context),
        requireCartOfVisitor(request),
    ]);
    await answerWithCart(request, response, guestCartId, async () => {
        const input = readInput(JoinCartsInput, {
            ...fieldsOf(body),
            ...fromVisitor(request),
            customerId,
            guestCartId,
        });
        const accountCartId = await findCartOfAccount(scope, customerId);
        const notes = await Promise.all(
            [guestCartId, accountCartId ?? guestCartId].map((id) =>
                readNotes(scope, id),
            ),
        );
        const { result } = await joinCarts(scope).run({ input });
        return {
            cart: await readCartView(
                scope,
                result.cartId,
                languageOf(request),
                notes.flatMap(({ discountOrder }) => discountOrder),
            ),
            cartId: result.cartId,
        };
    });
}
