import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { type Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { z } from 'zod';

import { SITE_LISTS } from './search-lists';

const NAMES_IN_USE = `
    select list."name", version."physical_name"
    from "search_index_version" version
    join "search_index" list on list."id" = version."search_index_id"
        and list."active_version" = version."version"
    where list."name" = any(?)
        and list."deleted_at" is null and version."deleted_at" is null`;

const Rows = z.object({
    rows: z.array(
        z.object({ name: z.string(), physical_name: z.string().min(1) }),
    ),
});

export type ListNames = Partial<Record<Locale, string>>;

export async function readSearchLists(
    scope: MedusaContainer,
): Promise<ListNames> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(NAMES_IN_USE, [Object.values(SITE_LISTS)]);
    const names = new Map(
        Rows.parse(found).rows.map((row) => [row.name, row.physical_name]),
    );
    return Object.fromEntries(
        LOCALES.flatMap((language) => {
            const name = names.get(SITE_LISTS[language]);
            return name !== undefined && mayLeave(OutsideService.Algolia, name)
                ? [[language, name] as const]
                : [];
        }),
    );
}
