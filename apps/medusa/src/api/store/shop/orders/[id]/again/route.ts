import type { MedusaResponse } from '@medusajs/framework/http';
import {
    OrderAgainInput,
    type OrderedAgain,
} from '@minomarkt/shared/shapes/checkout';

import { readInput } from '~/api/read-input';
import {
    actorOf,
    askedOrderOf,
    customerIdOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { makeOnce } from '~/lib/make-once';
import { orderAgain } from '~/workflows/account/order-again';

const DOUBLE_CLICK_SECONDS = 10;

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderedAgain>,
): Promise<void> {
    const { body, scope } = request;
    const input = readInput(OrderAgainInput, body);
    const asked = askedOrderOf(request);
    const person = customerIdOf(request) ?? input.cartId ?? input.key;
    const again = await makeOnce(
        scope,
        `order-again:${person}:${asked.number}`,
        () =>
            orderAgain(scope, {
                actor: actorOf(request),
                asked,
                input,
                language: languageOf(request),
            }),
        DOUBLE_CLICK_SECONDS,
    );
    response.set('cache-control', 'no-store').json(again);
}
