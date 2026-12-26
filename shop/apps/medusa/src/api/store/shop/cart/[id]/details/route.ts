import type { MedusaResponse } from '@medusajs/framework/http';
import { Modules } from '@medusajs/framework/utils';
import {
    type CartView,
    SetDetailsInput,
} from '@minomarkt/shared/shapes/cart';
import { Channel } from '@minomarkt/shared/values/people';

import { setDetails } from '../../../../../../workflows/cart/set-details.ts';
import { readCartView } from '../../../../../../workflows/cart-reading/read-cart-view.ts';
import { requireOwnCart } from '../../../../../../workflows/checkout/own-cart.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    fieldsOf,
    readCustomerId,
    visitorActor,
    type VisitorRequest,
} from '../../../visitor.ts';

async function readAccountEmail(
    { scope }: VisitorRequest,
    customerId: string,
): Promise<string> {
    const { email } = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['email'] });
    return email ?? '';
}

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView>,
): Promise<void> {
    const { body, params, scope } = request;
    const cartId = params.id ?? '';
    const customerId = await readCustomerId(request);
    await requireOwnCart(scope, { cartId, customerId });
    const input = readInput(SetDetailsInput, {
        ...fieldsOf(body),
        actor: visitorActor(customerId),
        cartId,
        channel: Channel.Site,
    });
    const email =
        customerId === null
            ? input.details.email
            : await readAccountEmail(request, customerId);
    await setDetails(scope).run({
        input: { ...input, details: { ...input.details, email } },
    });
    response
        .set('cache-control', 'no-store')
        .json(await readCartView(scope, cartId));
}
