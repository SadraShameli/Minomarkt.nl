import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    type ItemsNow,
    ItemsNowQuestion,
    type MenuNow,
} from '@minomarkt/shared/shapes/catalogue';

import { readInput } from '~/api/read-input';
import { readItemsNow } from '~/workflows/menu/read-items-now';
import { readMenuNow } from '~/workflows/menu/read-menu-now';

export async function GET(
    { query, scope }: MedusaRequest,
    response: MedusaResponse<ItemsNow | MenuNow>,
): Promise<void> {
    response
        .set('cache-control', 'no-store')
        .json(
            query.ids === undefined
                ? await readMenuNow(scope)
                : await readItemsNow(scope, readInput(ItemsNowQuestion, query)),
        );
}
