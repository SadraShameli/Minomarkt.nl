import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { type CartAnswer, JoinCartsInput } from '@minomarkt/shared/shapes/cart';

import { requireCustomer } from '../../../../../../modules/people/access/require-customer.ts';
import {
    findCartOfAccount,
    joinCarts,
} from '../../../../../../workflows/cart/join-carts.ts';
import { readNotes } from '../../../../../../workflows/cart/write-notes.ts';
import { readCartView } from '../../../../../../workflows/cart-reading/read-cart-view.ts';
import { readInput } from '../../../../../read-input.ts';
import { fieldsOf } from '../../../visitor.ts';
import {
    answerWithCart,
    fromVisitor,
    requireCartOfVisitor,
} from '../../answer-with-cart.ts';

export async function POST(
    request: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<CartAnswer | Refusal>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    const guestCartId = await requireCartOfVisitor(request);
    await answerWithCart(scope, response, guestCartId, async () => {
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
                notes.flatMap(({ discountOrder }) => discountOrder),
            ),
            cartId: result.cartId,
        };
    });
}
