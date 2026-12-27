import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';

import { endThisSession } from '../../../../../modules/people/access/ended-session.ts';
import { requireCustomer } from '../../../../../modules/people/access/require-customer.ts';

export async function POST(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    await requireCustomer(scope, auth);
    await endThisSession(scope, auth);
    response.json({ received: true });
}
