import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { readMode } from '@minomarkt/shared/mode';

import { readEnvironment } from '../../../environment';
import { withRedis } from '../../../lib/redis';

const CONNECT_SECONDS = 5;

export async function GET(
    _request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const [database, redis] = await Promise.all([
        answers(askDatabase(readEnvironment().MEDUSA_DATABASE_URL)),
        answers(withRedis((client) => client.ping())),
    ]);
    response.set('cache-control', 'no-store').json({
        commit: process.env.SHOP_COMMIT || null,
        mode: readMode(),
        database,
        redis,
    });
}

async function askDatabase(address: string): Promise<void> {
    await using database = new Bun.SQL(address, {
        connectionTimeout: CONNECT_SECONDS,
        max: 1,
    });
    await database`SELECT 1`;
}

function answers(question: Promise<unknown>): Promise<boolean> {
    return question.then(
        () => true,
        () => false,
    );
}
