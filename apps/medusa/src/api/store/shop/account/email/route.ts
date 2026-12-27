import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { EmailChangeInput } from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { askEmailChange } from '~/workflows/account/email-change';

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<Received>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const { customerId } = await requireCustomer(scope, auth_context);
    const input = readInput(EmailChangeInput, body);
    await askEmailChange(scope, {
        ...input,
        customerId,
        language: languageOf(request),
    });
    response.json({ received: true });
}
