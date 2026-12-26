import type { MedusaResponse } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    type CartView,
    SetDetailsInput,
} from '@minomarkt/shared/shapes/cart';
import { Channel } from '@minomarkt/shared/values/people';

import {
    readCustomer,
    type SignedInCustomer,
} from '../../../../../../modules/people/access/require-customer.ts';
import { setDetails } from '../../../../../../workflows/cart/set-details.ts';
import { readCartView } from '../../../../../../workflows/cart-reading/read-cart-view.ts';
import { requireOwnCart } from '../../../../../../workflows/checkout/own-cart.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    fieldsOf,
    visitorActor,
    type VisitorRequest,
} from '../../../visitor.ts';

async function readAccountEmail(
    scope: MedusaContainer,
    { customerId }: SignedInCustomer,
): Promise<string> {
    const { email } = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['email'] });
    return email ?? '';
}

export async function POST(
    { auth_context, body, params, scope }: VisitorRequest,
    response: MedusaResponse<CartView>,
): Promise<void> {
    const cartId = params.id ?? '';
    const customer = await readCustomer(scope, auth_context);
    await requireOwnCart(scope, {
        cartId,
        customerId: customer?.customerId ?? null,
    });
    const input = readInput(SetDetailsInput, {
        ...fieldsOf(body),
        actor: visitorActor(customer),
        cartId,
        channel: Channel.Site,
    });
    const email =
        customer === null
            ? input.details.email
            : await readAccountEmail(scope, customer);
    await setDetails(scope).run({
        input: { ...input, details: { ...input.details, email } },
    });
    response
        .set('cache-control', 'no-store')
        .json(await readCartView(scope, cartId));
}
