import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { FormKind } from '@minomarkt/shared/values/requests';

import { readVisitor } from '~/api/limits/visitor';
import { checkRequest } from '~/workflows/requests/check-request';
import { takeRequest } from '~/workflows/requests/take-request';

const RECEIVED = { received: true } as const;

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await takeRequest(request.scope).run({
        input: {
            input: checkRequest(request.body, [
                FormKind.Catering,
                FormKind.Contact,
            ]),
            visitor: readVisitor(request, request.path),
        },
    });
    response.status(201).json(RECEIVED);
}
