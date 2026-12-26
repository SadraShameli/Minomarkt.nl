import { createHash, timingSafeEqual } from 'node:crypto';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { PartCheck, type ShopCheck } from '@minomarkt/shared/shapes/shop-check';

import { environment } from '~/environment';
import { readShopCheck } from '~/server/shop';

const CHECK_KEY = 'x-check-key';
const NEVER_KEPT = { 'cache-control': 'no-store' };
const NO_ANSWER: ShopCheck = { parts: {}, shop: PartCheck.NotGood };

const Status = { Good: 200, NotFound: 404, NotGood: 503 } as const;

function fingerprintOf(text: string): Buffer {
    return createHash('sha256').update(text).digest();
}

function hasKey({ headers }: Request): boolean {
    return timingSafeEqual(
        fingerprintOf(headers.get(CHECK_KEY) ?? ''),
        fingerprintOf(environment.SHOP_CHECK_KEY),
    );
}

export async function GET(request: Request): Promise<Response> {
    if (!hasKey(request)) {
        return new Response(null, {
            headers: NEVER_KEPT,
            status: Status.NotFound,
        });
    }
    const answer = await readShopCheck();
    const check = isProblem(answer) ? NO_ANSWER : answer;
    return Response.json(check, {
        headers: NEVER_KEPT,
        status:
            check.shop === PartCheck.Good ? Status.Good : Status.NotGood,
    });
}
