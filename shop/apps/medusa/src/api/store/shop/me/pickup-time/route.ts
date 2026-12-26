import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { PreferredTime } from '@minomarkt/shared/shapes/account';
import { ActorKind } from '@minomarkt/shared/values/people';

import { requireCustomer } from '../../../../../modules/people/access/require-customer.ts';
import { savePickupTime } from '../../../../../workflows/account/save-pickup-time.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<PreferredTime>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { result } = await savePickupTime(scope).run({
        input: {
            actor: { customerId, kind: ActorKind.Customer },
            wish: readInput(PreferredTime, body),
        },
    });
    response.json(result);
}
