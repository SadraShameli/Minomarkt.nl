import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { ClaimedOrders } from '@minomarkt/shared/shapes/account';
import { ActionInput } from '@minomarkt/shared/shapes/answers';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { claimOrders } from '~/workflows/account/claim-orders';

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ClaimedOrders>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    const { key } = readInput(ActionInput, body);
    const language = languageOf(request);
    response.json(await claimOrders(scope, { customerId, key, language }));
}
