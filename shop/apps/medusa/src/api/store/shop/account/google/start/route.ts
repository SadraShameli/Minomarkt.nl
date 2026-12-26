import type { MedusaResponse } from '@medusajs/framework/http';
import {
    type GoogleStart,
    GoogleStartInput,
} from '@minomarkt/shared/shapes/sign-in';

import { readCustomer } from '../../../../../../modules/people/access/require-customer.ts';
import { startGoogle } from '../../../../../../workflows/account/google.ts';
import { readInput } from '../../../../../read-input.ts';
import type { VisitorRequest } from '../../../visitor.ts';

export async function POST(
    { auth_context, body, scope }: VisitorRequest,
    response: MedusaResponse<GoogleStart>,
): Promise<void> {
    const input = readInput(GoogleStartInput, body);
    const customer = await readCustomer(scope, auth_context);
    response.json(
        await startGoogle(scope, {
            ...input,
            customerId: customer?.customerId ?? null,
        }),
    );
}
