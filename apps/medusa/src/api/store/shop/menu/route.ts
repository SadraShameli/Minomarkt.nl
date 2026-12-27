import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import { readCatalogue } from '~/workflows/menu/read-catalogue';

export async function GET(
    { scope }: MedusaRequest,
    response: MedusaResponse<Menu>,
): Promise<void> {
    response.json(await readCatalogue(scope));
}
