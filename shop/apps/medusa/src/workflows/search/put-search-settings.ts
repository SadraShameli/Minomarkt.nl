import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { openAlgolia } from '../../modules/algolia/client.ts';
import { putSettings } from '../../modules/algolia/put-settings.ts';
import { SearchList } from './fill-list.ts';
import { readSearchList } from './read-search-list.ts';

export async function putSearchSettings(
    scope: MedusaContainer,
): Promise<string | null> {
    const list = await readSearchList(scope);
    const client = list === null ? null : await openAlgolia(list);
    if (list === null || client === null) {
        return null;
    }
    const { settings } = scope
        .resolve(Modules.SEARCH)
        .getIndex(SearchList.Site);
    await putSettings(client, list, settings);
    return list;
}
