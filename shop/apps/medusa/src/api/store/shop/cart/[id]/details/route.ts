import type { MedusaResponse } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { CartDetails, type CartView } from '@minomarkt/shared/shapes/cart';
import { ActorInput } from '@minomarkt/shared/shapes/staff';

import { setDetails } from '../../../../../../workflows/cart/set-details.ts';
import { readNotes } from '../../../../../../workflows/cart/write-notes.ts';
import { readCartView } from '../../../../../../workflows/cart-reading/read-cart-view.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actionOf,
    customerIdOf,
    fieldsOf,
    type VisitorRequest,
} from '../../../visitor.ts';
import {
    answerWithCart,
    requireCartOfVisitor,
} from '../../answer-with-cart.ts';

async function readAccountEmail(
    scope: MedusaContainer,
    customerId: string,
): Promise<string> {
    const { email } = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['email'] });
    return email ?? '';
}

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { body, scope } = request;
    const cartId = await requireCartOfVisitor(request);
    await answerWithCart(scope, response, cartId, async () => {
        const action = readInput(ActorInput, actionOf(request));
        const details = readInput(CartDetails, fieldsOf(body).details);
        const customerId = customerIdOf(request);
        const email =
            customerId === null
                ? details.email
                : await readAccountEmail(scope, customerId);
        const { discountOrder } = await readNotes(scope, cartId);
        await setDetails(scope).run({
            input: { ...action, cartId, details: { ...details, email } },
        });
        return readCartView(scope, cartId, discountOrder);
    });
}
