import { createHash, timingSafeEqual } from 'node:crypto';

import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { readMode } from '@minomarkt/shared/mode';

import { readEnvironment } from '../../../environment';
import { withRedis } from '../../../lib/redis';

const CONNECT_SECONDS = 5;

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const environment = readEnvironment();
    if (!isSame(request.get('x-site-key') ?? '', environment.SITE_KEY)) {
        response.sendStatus(404);
        return;
    }
    const [database, redis] = await Promise.all([
        answers(askDatabase(environment.MEDUSA_DATABASE_URL)),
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

function isSame(given: string, wanted: string): boolean {
    return timingSafeEqual(hash(given), hash(wanted));
}

function hash(value: string): Buffer {
    return createHash('sha256').update(value).digest();
}
