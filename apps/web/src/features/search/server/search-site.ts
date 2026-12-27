import 'server-only';

import { captureRepeated } from '@minomarkt/observability/logger';
import { ListGroup } from '@minomarkt/shared/values/search';

import {
    type FoundDocument,
    readListAtAlgolia,
    searchAlgolia,
} from './search-algolia';
import { searchOurselves } from './search-fallback';

const SIGN_THAT_COUNTS = /[\p{Letter}\p{Number}]/u;
const PAGE_ID = /^(?:page:)?(?:articles|pages)-/;

export interface FoundOnSite {
    readonly articleIds: readonly string[];
    readonly dishIds: readonly string[];
    readonly packageIds: readonly string[];
    readonly pageIds: readonly string[];
}

function idsPerKind(found: readonly FoundDocument[]): FoundOnSite {
    const idsOf = (group: ListGroup): string[] =>
        found
            .filter((document) => document.group === group)
            .map(({ id }) => id.replace(PAGE_ID, ''));
    return {
        articleIds: idsOf(ListGroup.Articles),
        dishIds: idsOf(ListGroup.Dishes),
        packageIds: idsOf(ListGroup.Packages),
        pageIds: idsOf(ListGroup.Pages),
    };
}

function report(source: string, error: unknown): void {
    const reason = error instanceof Error ? error.name : 'unknown';
    captureRepeated(new Error(`${source} did not answer a search: ${reason}`), {
        tag: 'search',
    });
}

async function askAlgoliaFirst(
    word: string,
    kinds: readonly ListGroup[],
): Promise<FoundDocument[] | null> {
    try {
        const list = await readListAtAlgolia();
        return list && (await searchAlgolia(list, word, kinds));
    } catch (error) {
        report('Algolia', error);
        return null;
    }
}

export async function searchSite(
    word: string,
    kinds: readonly ListGroup[] = Object.values(ListGroup),
): Promise<FoundOnSite | null> {
    const asked = word.trim().toLowerCase();
    if (kinds.length === 0 || !SIGN_THAT_COUNTS.test(asked)) {
        return idsPerKind([]);
    }
    const found = await askAlgoliaFirst(asked, kinds);
    if (found !== null) {
        return idsPerKind(found);
    }
    try {
        return idsPerKind(await searchOurselves(asked, kinds));
    } catch (error) {
        report('Our own search', error);
        return null;
    }
}
