import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { ClaimedOrders } from '@minomarkt/shared/shapes/account';
import { ActionInput } from '@minomarkt/shared/shapes/answers';

import { requireCustomer } from '../../../../../modules/people/access/require-customer.ts';
import { claimOrders } from '../../../../../workflows/account/claim-orders.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<ClaimedOrders>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { key } = readInput(ActionInput, body);
    response.json(await claimOrders(scope, { customerId, key }));
}
