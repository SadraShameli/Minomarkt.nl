import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type PrivacyAsked,
    PrivacyInput,
} from '@minomarkt/shared/shapes/privacy';

import { readInput } from '~/api/read-input';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { askPrivacy } from '~/workflows/account/privacy-request';

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<PrivacyAsked>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const { kind } = readInput(PrivacyInput, body);
    const { result } = await askPrivacy(scope).run({
        input: { customerId, kind },
    });
    response.json(result);
}
