import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { LOCALES } from '@minomarkt/shared/values/locale';

import { openAlgolia } from '~/modules/algolia/client';
import { putSettings } from '~/modules/algolia/put-settings';

import { readSearchLists } from './read-search-lists';
import { SITE_LISTS } from './search-lists';

export async function putSearchSettings(
    scope: MedusaContainer,
): Promise<string[]> {
    const names = await readSearchLists(scope);
    const done = await Promise.all(
        LOCALES.map(async (language) => {
            const list = names[language];
            const client = list === undefined ? null : await openAlgolia(list);
            if (list === undefined || client === null) {
                return [];
            }
            const { settings } = scope
                .resolve(Modules.SEARCH)
                .getIndex(SITE_LISTS[language]);
            await putSettings(client, list, settings);
            return [list];
        }),
    );
    return done.flat();
}
