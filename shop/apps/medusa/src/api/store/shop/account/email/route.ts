import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { EmailChangeInput } from '@minomarkt/shared/shapes/sign-in';

import { requireCustomer } from '../../../../../modules/people/access/require-customer.ts';
import { askEmailChange } from '../../../../../workflows/account/email-change.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const input = readInput(EmailChangeInput, body);
    await askEmailChange(scope, { ...input, customerId });
    response.json({ received: true });
}
