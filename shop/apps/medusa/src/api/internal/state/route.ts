import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { askStores } from '@minomarkt/observing/stores';
import { readMode } from '@minomarkt/shared/mode';

import { readCommit, readEnvironment } from '~/environment';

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
        commit: readCommit(),
        mode: readMode(),
        ...stores,
    });
}
