import type { MedusaResponse } from '@medusajs/framework/http';
import { ActionKey } from '@minomarkt/shared/shapes/basics';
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
import { makeOnce, scopedActionKey } from '~/lib/make-once';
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
    const key = await makeOnce(
        scope,
        scopedActionKey(`reorder-press:${person}:${asked.number}`),
        async () => input.key,
        DOUBLE_CLICK_SECONDS,
    );
    const again = await orderAgain(scope, {
        actor: actorOf(request),
        asked,
        input: { ...input, key: ActionKey.parse(key) },
        language: languageOf(request),
    });
    response.set('cache-control', 'no-store').json(again);
}
