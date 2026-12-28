import type { Id } from '@minomarkt/shared/shapes/basics';
import { MenuNow } from '@minomarkt/shared/shapes/catalogue';

import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

export function askMenuNow(
    ids: readonly Id[],
    signal: AbortSignal,
): Promise<MenuNow> {
    const question = new URLSearchParams({ ids: ids.join(',') });
    return askSite(`${apiRoutes.menuNow}?${question}`, MenuNow, signal);
}
