import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type OwnOrders,
    OwnOrdersQuestion,
} from '@minomarkt/shared/shapes/account';

import { requireCustomer } from '../../../../../modules/people/access/require-customer.ts';
import { readOrders } from '../../../../../workflows/account/read-orders.ts';
import { readInput } from '../../../../read-input.ts';

export async function GET(
    { auth_context, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OwnOrders>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const question = readInput(OwnOrdersQuestion, query);
    response
        .set('cache-control', 'no-store')
        .json(await readOrders(scope, customerId, question));
}
