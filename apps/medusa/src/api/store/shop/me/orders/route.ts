import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type OwnOrders,
    OwnOrdersQuestion,
} from '@minomarkt/shared/shapes/account';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { readOrders } from '~/workflows/account/read-orders';

export async function GET(
    { auth_context, locale, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OwnOrders>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const question = readInput(OwnOrdersQuestion, query);
    response
        .set('cache-control', 'no-store')
        .json(
            await readOrders(
                scope,
                customerId,
                question,
                languageOf({ locale }),
            ),
        );
}
