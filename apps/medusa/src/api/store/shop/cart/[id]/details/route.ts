import type { MedusaResponse } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { CartDetails, type CartView } from '@minomarkt/shared/shapes/cart';
import { ActorInput } from '@minomarkt/shared/shapes/staff';

import { readInput } from '~/api/read-input';
import {
    answerWithCart,
    requireCartOfVisitor,
} from '~/api/store/shop/cart/answer-with-cart';
import {
    actionOf,
    customerIdOf,
    fieldsOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { emailOf } from '~/lib/email-of';
import { readCartView } from '~/workflows/cart-reading/read-cart-view';
import { setDetails } from '~/workflows/cart/set-details';
import { readNotes } from '~/workflows/cart/write-notes';

async function readAccountEmail(
    scope: MedusaContainer,
    customerId: string,
): Promise<string> {
    const customer = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['email'] });
    return emailOf(customer) ?? '';
}

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { body, scope } = request;
    const [cartId, { discountOrder }] = await Promise.all([
        requireCartOfVisitor(request),
        readNotes(scope, request.params.id ?? ''),
    ]);
    await answerWithCart(request, response, cartId, async () => {
        const action = readInput(ActorInput, actionOf(request));
        const details = readInput(CartDetails, fieldsOf(body).details);
        const customerId = customerIdOf(request);
        const email =
            customerId === null
                ? details.email
                : await readAccountEmail(scope, customerId);
        await setDetails(scope).run({
            input: { ...action, cartId, details: { ...details, email } },
        });
        return readCartView(
            scope,
            cartId,
            languageOf(request),
            discountOrder,
        );
    });
}
