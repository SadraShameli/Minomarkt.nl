import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    ChangePasswordInput,
    type Session,
} from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { isLongSession } from '~/workflows/account/customer-token';
import { changePassword } from '~/workflows/account/passwords';

export async function POST(
    { auth_context, body, locale, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Session>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const input = readInput(ChangePasswordInput, body);
    response.json(
        await changePassword(scope, {
            ...input,
            customerId,
            language: languageOf({ locale }),
            staySignedIn: isLongSession(auth_context),
        }),
    );
}
