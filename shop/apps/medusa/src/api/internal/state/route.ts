import { createHash, timingSafeEqual } from 'node:crypto';

import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { askStores } from '@minomarkt/observing/stores';
import { readMode } from '@minomarkt/shared/mode';

import { readEnvironment } from '../../../environment';

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const environment = readEnvironment();
    if (!isSame(request.get('x-site-key') ?? '', environment.SITE_KEY)) {
        response.sendStatus(404);
        return;
    }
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

function isSame(given: string, wanted: string): boolean {
    return timingSafeEqual(hash(given), hash(wanted));
}

function hash(value: string): Buffer {
    return createHash('sha256').update(value).digest();
}
