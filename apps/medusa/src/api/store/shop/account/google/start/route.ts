import type { MedusaResponse } from '@medusajs/framework/http';
import {
    type GoogleStart,
    GoogleStartInput,
} from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import { languageOf, type VisitorRequest } from '~/api/store/shop/visitor';
import { readCustomer } from '~/modules/people/access/require-customer';
import { startGoogle } from '~/workflows/account/google';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<GoogleStart>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const input = readInput(GoogleStartInput, body);
    const customer = await readCustomer(scope, auth_context);
    response.json(
        await startGoogle(scope, {
            ...input,
            customerId: customer?.customerId ?? null,
            language: languageOf(request),
        }),
    );
}
