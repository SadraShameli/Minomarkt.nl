import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';

import { makeChallenge } from '../../../../../workflows/requests/judge.ts';

export async function GET(
    _request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    response.set('Cache-Control', 'no-store').json(await makeChallenge());
}
