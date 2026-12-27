import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import { languageOf } from '~/api/store/shop/visitor';
import { readCatalogue } from '~/workflows/menu/read-catalogue';

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse<Menu>,
): Promise<void> {
    response.json(
        await readCatalogue(request.scope, null, languageOf(request)),
    );
}
