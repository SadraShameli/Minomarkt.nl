import * as z from 'zod';

import { PRETEND_MENU, type UseRedis } from './google-names.ts';

const LOCATION_HOST = 'mybusinessbusinessinformation.googleapis.com';
const MENU_HOST = 'mybusiness.googleapis.com';
const PATCH = 'PATCH';

const Menus = z.object({ menus: z.array(z.unknown()) });

function nameIn({ pathname }: URL): string {
    return pathname.split('/').slice(2).join('/');
}

export async function answerMenu(
    request: Request,
    withRedis: UseRedis,
): Promise<object | null> {
    const address = new URL(request.url);
    const name = nameIn(address);
    if (address.hostname === LOCATION_HOST) {
        return { metadata: { canHaveFoodMenus: true }, name };
    }
    if (address.hostname !== MENU_HOST) {
        return null;
    }
    if (request.method === PATCH) {
        const { menus } = Menus.parse(await request.json());
        await withRedis((redis) =>
            redis.set(PRETEND_MENU, JSON.stringify(menus)),
        );
        return { menus, name };
    }
    const kept = await withRedis((redis) => redis.get(PRETEND_MENU));
    return kept === null
        ? { name }
        : { menus: Menus.shape.menus.parse(JSON.parse(kept)), name };
}
