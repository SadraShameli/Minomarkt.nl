import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { AskedParts, type ShopCheck } from '@minomarkt/shared/shapes/shop-check';

import { readShopState } from '../../../workflows/running/read-shop-state.ts';
import { readBody } from '../../../workflows/settings/input.ts';

export async function GET(
    { query, scope }: MedusaRequest,
    response: MedusaResponse<ShopCheck>,
): Promise<void> {
    const parts = readBody(AskedParts, query.parts);
    response
        .set('cache-control', 'no-store')
        .json(await readShopState(scope, parts));
}
