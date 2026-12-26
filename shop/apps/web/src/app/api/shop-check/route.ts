import { createHash, timingSafeEqual } from 'node:crypto';

import { askStores } from '@minomarkt/observing/stores';
import { isProblem } from '@minomarkt/shared/shapes/answers';

import { environment } from '~/environment';
import { readShopCheck } from '~/server/shop';

const CHECK_HEADER = 'x-check-key';
const NEVER_KEPT = { 'cache-control': 'no-store' } as const;

const PartState = { Good: 'good', NotGood: 'not good' } as const;

function hash(value: string): Buffer {
    return createHash('sha256').update(value).digest();
}

function hasCheckKey(request: Request): boolean {
    const wanted = environment.SHOP_CHECK_KEY;
    const given = request.headers.get(CHECK_HEADER);
    return (
        wanted !== undefined &&
        given !== null &&
        timingSafeEqual(hash(given), hash(wanted))
    );
}

function wordOf(isGood: boolean) {
    return isGood ? PartState.Good : PartState.NotGood;
}

export async function GET(request: Request): Promise<Response> {
    if (!hasCheckKey(request)) {
        return new Response(null, { headers: NEVER_KEPT, status: 404 });
    }
    const [medusa, own] = await Promise.all([
        readShopCheck(),
        askStores({
            database: environment.PAYLOAD_DATABASE_URL,
            redis: environment.REDIS_URL,
        }),
    ]);
    const isMedusaUp = !isProblem(medusa);
    const parts: Record<string, boolean> = {
        content: own.database,
        medusa: isMedusaUp,
        ...(isMedusaUp ? medusa : {}),
    };
    const isGood = Object.values(parts).every(Boolean);
    return Response.json(
        {
            shop: wordOf(isGood),
            parts: Object.fromEntries(
                Object.entries(parts).map(([part, good]) => [
                    part,
                    wordOf(good),
                ]),
            ),
        },
        { headers: NEVER_KEPT, status: isGood ? 200 : 503 },
    );
}
