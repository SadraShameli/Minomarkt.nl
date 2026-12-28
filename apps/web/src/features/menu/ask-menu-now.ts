import type { Id } from '@minomarkt/shared/shapes/basics';
import { ItemsNow, MenuNow } from '@minomarkt/shared/shapes/catalogue';

import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

export function askMenuNow(signal: AbortSignal): Promise<MenuNow> {
    return askSite(apiRoutes.menuNow, MenuNow, signal);
}

export function askItemsNow(
    ids: readonly Id[],
    signal: AbortSignal,
): Promise<ItemsNow> {
    const question = new URLSearchParams({ ids: ids.join(',') });
    return askSite(`${apiRoutes.menuNow}?${question}`, ItemsNow, signal);
}
