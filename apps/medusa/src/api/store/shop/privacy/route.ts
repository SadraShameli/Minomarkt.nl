import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type PrivacyAsked,
    PrivacyInput,
} from '@minomarkt/shared/shapes/privacy';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { askPrivacy } from '~/workflows/account/privacy-request';

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<PrivacyAsked>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    const { kind } = readInput(PrivacyInput, body);
    const { result } = await askPrivacy(scope).run({
        input: { customerId, kind, language: languageOf(request) },
    });
    response.json(result);
}
