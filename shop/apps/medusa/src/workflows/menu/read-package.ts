import type { MedusaContainer } from '@medusajs/framework/types';
import type { PackagePage } from '@minomarkt/shared/shapes/catalogue';

import { readCatalogue } from './read-catalogue.ts';
import { LONGEST_ROW } from './related-dishes.ts';

export async function readPackage(
    scope: MedusaContainer,
    address: string,
    { withDraft = false }: { readonly withDraft?: boolean } = {},
): Promise<PackagePage | null> {
    const { dishes, packages } = await readCatalogue(
        scope,
        withDraft ? address : null,
    );
    const found = packages.find(
        (candidate) => candidate.address === address,
    );
    return found
        ? {
              package: found,
              dishes: dishes.filter(({ id }) =>
                  found.items.some(({ dishId }) => dishId === id),
              ),
              related: packages
                  .filter(({ id }) => id !== found.id)
                  .slice(0, LONGEST_ROW),
          }
        : null;
}
