import type { MedusaContainer } from '@medusajs/framework/types';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';

import { readCatalogue } from './read-catalogue.ts';

export function readMenu(scope: MedusaContainer): Promise<Menu> {
    return readCatalogue(scope);
}
