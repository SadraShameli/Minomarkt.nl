import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';

import { readShopState } from '../../../workflows/running/read-shop-state.ts';

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    response
        .set('cache-control', 'no-store')
        .json(await readShopState(request.scope));
}
