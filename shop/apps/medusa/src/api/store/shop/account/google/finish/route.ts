import type { MedusaResponse } from '@medusajs/framework/http';
import {
    type GoogleFinished,
    GoogleFinishInput,
} from '@minomarkt/shared/shapes/sign-in';

import { readCustomer } from '../../../../../../modules/people/access/require-customer.ts';
import { finishGoogle } from '../../../../../../workflows/account/google.ts';
import { readVisitor } from '../../../../../limits/visitor.ts';
import { readInput } from '../../../../../read-input.ts';
import type { VisitorRequest } from '../../../visitor.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<GoogleFinished>,
): Promise<void> {
    const { auth_context, body, path, scope } = request;
    const input = readInput(GoogleFinishInput, body);
    const customer = await readCustomer(scope, auth_context);
    response.json(
        await finishGoogle(scope, {
            ...input,
            customerId: customer?.customerId ?? null,
            visitor: readVisitor(request, path),
        }),
    );
}
