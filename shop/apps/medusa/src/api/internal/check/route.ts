import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { ShopCheck } from '@minomarkt/shared/shapes/shop-check';

import { readShopState } from '../../../workflows/running/read-shop-state.ts';

export async function GET(
    { scope }: MedusaRequest,
    response: MedusaResponse<ShopCheck>,
): Promise<void> {
    response
        .set('cache-control', 'no-store')
        .json(await readShopState(scope));
}
