import { MovedAddress } from '@minomarkt/shared/shapes/moved-address';

import { redirectToShopItem } from '~/server/content/redirects';

const HEADERS = { 'cache-control': 'no-store' } as const;

export async function POST(request: Request): Promise<Response> {
    const body: unknown = await request.json().catch(() => null);
    const moved = MovedAddress.safeParse(body);
    if (!moved.success) {
        return new Response(null, { headers: HEADERS, status: 400 });
    }
    await redirectToShopItem(moved.data);
    return new Response(null, { headers: HEADERS, status: 204 });
}
