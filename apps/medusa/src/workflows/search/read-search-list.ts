import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { z } from 'zod';

import { SearchList } from './fill-list.ts';

const NAME_IN_USE = `
    select version."physical_name" from "search_index_version" version
    join "search_index" list on list."id" = version."search_index_id"
        and list."active_version" = version."version"
    where list."name" = ?
        and list."deleted_at" is null and version."deleted_at" is null`;

const Rows = z.object({
    rows: z.array(z.object({ physical_name: z.string().min(1) })).max(1),
});

export async function readSearchList(
    scope: MedusaContainer,
): Promise<string | null> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(NAME_IN_USE, [SearchList.Site]);
    const name = Rows.parse(found).rows[0]?.physical_name;
    return name !== undefined && mayLeave(OutsideService.Algolia, name)
        ? name
        : null;
}
