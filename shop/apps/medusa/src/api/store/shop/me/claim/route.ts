import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { ClaimedOrders } from '@minomarkt/shared/shapes/account';
import { ActionInput } from '@minomarkt/shared/shapes/answers';

import { readInput } from '~/api/read-input';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { claimOrders } from '~/workflows/account/claim-orders';

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<ClaimedOrders>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { key } = readInput(ActionInput, body);
    response.json(await claimOrders(scope, { customerId, key }));
}
