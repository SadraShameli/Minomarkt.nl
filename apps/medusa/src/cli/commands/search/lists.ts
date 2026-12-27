import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';

import { sendOutsideCopy, SendResult } from '~/lib/outside-copy';
import algolia, { CHANGED_DOCUMENTS } from '~/outside-copies/algolia';
import { fillList, SearchList } from '~/workflows/search/fill-list';

export const LIST_NAMES = {
    [SearchList.Dishes]: 'Eigen zoeklijst',
    [SearchList.Site]: 'Zoeklijst bij Algolia',
} as const satisfies Readonly<Record<SearchList, string>>;

export const LISTS = [SearchList.Dishes, SearchList.Site] as const;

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
    for (const list of LISTS) {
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
        for (const index of LISTS) {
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
