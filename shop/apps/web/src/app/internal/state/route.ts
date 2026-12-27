import { askStores } from '@minomarkt/observing/stores';
import { readMode } from '@minomarkt/shared/mode';
import { connection } from 'next/server';
import { getPayload } from 'payload';

import { environment } from '~/environment';
import config from '~/payload.config';

async function startPlannedPages(): Promise<void> {
    try {
        await getPayload({ config, cron: true });
    } catch (error) {
        console.error('The clock for planned pages did not start.', error);
    }
}

export async function GET(): Promise<Response> {
    await connection();
    void startPlannedPages();
    const stores = await askStores({
        database: environment.PAYLOAD_DATABASE_URL,
        redis: environment.REDIS_URL,
    });
    return Response.json(
        {
            commit: environment.SHOP_COMMIT ?? null,
            mode: readMode(),
            ...stores,
        },
        { headers: { 'cache-control': 'no-store' } },
    );
}
