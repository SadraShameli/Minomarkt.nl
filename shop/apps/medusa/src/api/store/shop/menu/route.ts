import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import { readMenu } from '../../../../workflows/menu/read-menu.ts';

export async function GET(
    { scope }: MedusaRequest,
    response: MedusaResponse<Menu>,
): Promise<void> {
    response.json(await readMenu(scope));
}
