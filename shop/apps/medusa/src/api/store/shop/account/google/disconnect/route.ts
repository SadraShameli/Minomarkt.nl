import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';

import { requireCustomer } from '../../../../../../modules/people/access/require-customer.ts';
import { disconnectGoogle } from '../../../../../../workflows/account/google.ts';

export async function POST(
    { auth_context, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    await disconnectGoogle(scope, customerId);
    response.json({ received: true });
}
