import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    type MenuNow,
    MenuNowQuestion,
} from '@minomarkt/shared/shapes/catalogue';

import { readInput } from '~/api/read-input';
import { readMenuNow } from '~/workflows/menu/read-menu-now';

export async function GET(
    { query, scope }: MedusaRequest,
    response: MedusaResponse<MenuNow>,
): Promise<void> {
    response
        .set('cache-control', 'no-store')
        .json(await readMenuNow(scope, readInput(MenuNowQuestion, query)));
}
