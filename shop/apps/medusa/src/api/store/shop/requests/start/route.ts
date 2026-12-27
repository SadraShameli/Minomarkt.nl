import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';

import { readVisitor } from '~/api/limits/visitor';
import { noteStart } from '~/workflows/requests/judge';

const RECEIVED = { received: true } as const;

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const visitor = readVisitor(request, request.path);
    if (visitor !== null) {
        await noteStart(visitor);
    }
    response.set('Cache-Control', 'no-store').json(RECEIVED);
}
