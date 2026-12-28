import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { OrderedBefore } from '@minomarkt/shared/shapes/account';

import { paidBefore } from '~/modules/orders/paid-before';
import { requireCustomer } from '~/modules/people/access/require-customer';

export async function GET(
    { auth_context, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OrderedBefore>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const orderedBefore = await paidBefore(scope, {
        customerId,
        emailKey: null,
        exceptOrderId: null,
        phoneKey: null,
    });
    response.set('cache-control', 'no-store').json({ orderedBefore });
}
