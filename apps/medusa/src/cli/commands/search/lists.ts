import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import algolia, { CHANGED_DOCUMENTS } from '~/integrations/algolia';
import { sendOutsideCopy, SendResult } from '~/lib/outside-copy';
import { fillList } from '~/workflows/search/fill-list';
import { SEARCH_LISTS, SearchList } from '~/workflows/search/search-lists';

export const LIST_NAMES = {
    [SearchList.Dishes]: 'Eigen zoeklijst',
    [SearchList.Site]: 'Zoeklijst bij Algolia',
    [SearchList.SiteInEnglish]: 'Zoeklijst bij Algolia, Engels',
    [SearchList.SiteInGerman]: 'Zoeklijst bij Algolia, Duits',
    [SearchList.SiteInTurkish]: 'Zoeklijst bij Algolia, Turks',
    [SearchList.SiteInArabic]: 'Zoeklijst bij Algolia, Arabisch',
    [SearchList.SiteInPersian]: 'Zoeklijst bij Algolia, Perzisch',
    [SearchList.SiteInPolish]: 'Zoeklijst bij Algolia, Pools',
    [SearchList.SiteInUkrainian]: 'Zoeklijst bij Algolia, Oekraïens',
} as const satisfies Readonly<Record<SearchList, string>>;

export type Filling = Parameters<typeof fillList>[2];

interface Changes {
    readonly removed: number;
    readonly written: number;
}

async function countChanges(
    scope: MedusaContainer,
    list: SearchList,
    filling: Filling,
): Promise<Changes> {
    let removed = 0;
    let written = 0;
    for await (const changes of fillList(scope, list, filling)) {
        for (const change of changes) {
            if (change.action === 'upsert') {
                written += change.documents.length;
            } else {
                removed += change.filters.id.length;
            }
        }
    }
    return { removed, written };
}

export async function changeLines(
    scope: MedusaContainer,
    filling: Filling,
): Promise<string[]> {
    const lines: string[] = [];
    for (const list of SEARCH_LISTS) {
        const { removed, written } = await countChanges(scope, list, filling);
        lines.push(
            `${LIST_NAMES[list]}: ${written} bijwerken, ${removed} verwijderen.`,
        );
    }
    return lines;
}

export async function syncLists(
    scope: MedusaContainer,
    dish: string | undefined,
): Promise<void> {
    const search = scope.resolve(Modules.SEARCH);
    if (dish !== undefined) {
        for (const index of SEARCH_LISTS) {
            await search.reindex({ filters: { id: [dish] }, index });
        }
        return;
    }
    await search.reindex({ index: SearchList.Dishes, since: new Date(0) });
    const result = await sendOutsideCopy(scope, algolia, CHANGED_DOCUMENTS);
    if (result !== SendResult.Done) {
        throw new Error(
            'Algolia heeft de wijzigingen nog niet. De taak outside-copies probeert het vanzelf opnieuw.',
        );
    }
}
