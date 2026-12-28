import type { MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { LinkView } from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import { customerIdOf, type VisitorRequest } from '~/api/store/shop/visitor';
import { lookAtAccountLink } from '~/workflows/account/use-sign-in-link';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<LinkView>,
): Promise<void> {
    const { code } = readInput(CodeInput, request.body);
    response.json(
        await lookAtAccountLink(request.scope, {
            code,
            customerId: customerIdOf(request),
        }),
    );
}
