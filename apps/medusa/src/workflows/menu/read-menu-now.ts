import type { MedusaContainer } from '@medusajs/framework/types';
import type { MenuNow } from '@minomarkt/shared/shapes/catalogue';

import { readPresent } from './read-present';

export async function readMenuNow(scope: MedusaContainer): Promise<MenuNow> {
    const { menu } = await readPresent(scope);
    return menu;
}
