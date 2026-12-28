import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import type { Locale } from '@minomarkt/shared/values/locale';

import { inLanguage } from '~/workflows/menu/in-language';

export async function readDishNames(
    scope: MedusaContainer,
    dishIds: readonly string[],
    withDeleted = false,
): Promise<ReadonlyMap<string, string>> {
    const dishes = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: [...new Set(dishIds)] },
            { select: ['id', 'title'], take: null, withDeleted },
        );
    return new Map(dishes.map(({ id, title }) => [id, title]));
}

export async function dishNamesInLanguage(
    scope: MedusaContainer,
    language: Locale,
    dishIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const names = await readDishNames(scope, dishIds);
    const shown = await inLanguage(
        scope,
        language,
        [...names].map(([id, title]) => ({ id, title })),
    );
    return new Map(shown.map(({ id, title }) => [id, title]));
}
