import type { MedusaResponse } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { CartDetails, type CartView } from '@minomarkt/shared/shapes/cart';
import { ActorInput } from '@minomarkt/shared/shapes/staff';

import { setDetails } from '../../../../../../workflows/cart/set-details.ts';
import { readCartView } from '../../../../../../workflows/cart-reading/read-cart-view.ts';
import { requireOwnCart } from '../../../../../../workflows/checkout/own-cart.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actionOf,
    customerIdOf,
    fieldsOf,
    type VisitorRequest,
} from '../../../visitor.ts';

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
    response: MedusaResponse<CartView>,
): Promise<void> {
    const { body, params, scope } = request;
    const cartId = params.id ?? '';
    const customerId = customerIdOf(request);
    await requireOwnCart(scope, { cartId, customerId });
    const action = readInput(ActorInput, actionOf(request));
    const details = readInput(CartDetails, fieldsOf(body).details);
    const email =
        customerId === null
            ? details.email
            : await readAccountEmail(scope, customerId);
    await setDetails(scope).run({
        input: { ...action, cartId, details: { ...details, email } },
    });
    response
        .set('cache-control', 'no-store')
        .json(await readCartView(scope, cartId));
}
