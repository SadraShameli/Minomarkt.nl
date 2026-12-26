import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { FormKind } from '@minomarkt/shared/values/requests';

import { checkRequest } from '../../../../workflows/requests/check-request.ts';
import { takeRequest } from '../../../../workflows/requests/take-request.ts';
import { readVisitor } from '../../../limits/visitor.ts';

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
