import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { askStores } from '@minomarkt/observing/stores';
import { readMode } from '@minomarkt/shared/mode';

import { readEnvironment } from '../../../environment';

export async function GET(
    _request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const environment = readEnvironment();
    const stores = await askStores({
        database: environment.MEDUSA_DATABASE_URL,
        redis: environment.REDIS_URL,
    });
    response.set('cache-control', 'no-store').json({
        commit: process.env.SHOP_COMMIT || null,
        mode: readMode(),
        ...stores,
    });
}
