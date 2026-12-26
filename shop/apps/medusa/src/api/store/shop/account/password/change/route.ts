import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    ChangePasswordInput,
    type Session,
} from '@minomarkt/shared/shapes/sign-in';

import { requireCustomer } from '../../../../../../modules/people/access/require-customer.ts';
import { isLongSession } from '../../../../../../workflows/account/customer-token.ts';
import { changePassword } from '../../../../../../workflows/account/passwords.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { auth_context, body, scope }: AuthenticatedMedusaRequest<unknown>,
    response: MedusaResponse<Session>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const input = readInput(ChangePasswordInput, body);
    response.json(
        await changePassword(scope, {
            ...input,
            customerId,
            staySignedIn: isLongSession(auth_context),
        }),
    );
}
