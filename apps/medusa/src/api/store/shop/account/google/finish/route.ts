import type { MedusaResponse } from '@medusajs/framework/http';
import { LimitName } from '@minomarkt/shared/limits';
import {
    type GoogleFinished,
    GoogleFinishInput,
} from '@minomarkt/shared/shapes/sign-in';

import { readVisitor } from '~/api/limits/visitor';
import { readInput } from '~/api/read-input';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { readCustomer } from '~/modules/people/access/require-customer';
import { finishGoogle } from '~/workflows/account/google';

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
            visitor: readVisitor(request, path, LimitName.RegisterIp),
        }),
    );
}
