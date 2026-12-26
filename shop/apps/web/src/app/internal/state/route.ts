import { askStores } from '@minomarkt/observing/stores';
import { readMode } from '@minomarkt/shared/mode';
import { connection } from 'next/server';

import { environment } from '~/environment';

export async function GET(): Promise<Response> {
    await connection();
    const stores = await askStores({
        database: environment.PAYLOAD_DATABASE_URL,
        redis: environment.REDIS_URL,
    });
    return Response.json(
        {
            commit: process.env.SHOP_COMMIT || null,
            mode: readMode(),
            ...stores,
        },
        { headers: { 'cache-control': 'no-store' } },
    );
}
