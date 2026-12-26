import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';

import { noteStart } from '../../../../../workflows/requests/judge.ts';
import { readVisitor } from '../../../../limits/visitor.ts';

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
