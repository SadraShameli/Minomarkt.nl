import 'server-only';

import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { ListGroup } from '@minomarkt/shared/shapes/search';
import { liteClient } from 'algoliasearch/lite';
import { getLocale } from 'next-intl/server';
import * as z from 'zod';

import { inTime } from '~/lib/in-time';
import { keep } from '~/server/keep';
import { readSettings } from '~/server/shop';

const LONGEST_WAIT_MS = 2000;
const KEPT_SECONDS = 600;
const MOST_FOUND = 1000;

const Answer = z.object({
    results: z.tuple([
        z.object({
            hits: z.array(
                z.object({ group: z.enum(ListGroup), objectID: z.string() }),
            ),
        }),
    ]),
});

export interface FoundDocument {
    readonly group: ListGroup;
    readonly id: string;
}

export interface ListAtAlgolia {
    readonly appId: string;
    readonly listName: string;
    readonly searchKey: string;
}

export async function readListAtAlgolia(): Promise<ListAtAlgolia | null> {
    const settings = await readSettings();
    if (isProblem(settings)) {
        return null;
    }
    const { appId, enabled, listNames, searchKey } = settings.search;
    const listName = listNames[await getLocale()];
    return enabled &&
        appId !== '' &&
        searchKey !== '' &&
        listName !== undefined &&
        mayLeave(OutsideService.Algolia, listName)
        ? { appId, listName, searchKey }
        : null;
}

async function askAlgolia(
    { appId, listName, searchKey }: ListAtAlgolia,
    word: string,
    kinds: readonly ListGroup[],
): Promise<FoundDocument[]> {
    const answer = await inTime(
        liteClient(appId, searchKey).searchForHits({
            requests: [
                {
                    analytics: false,
                    attributesToHighlight: [],
                    attributesToRetrieve: ['group'],
                    clickAnalytics: false,
                    filters: kinds.map((kind) => `group:${kind}`).join(' OR '),
                    hitsPerPage: MOST_FOUND,
                    indexName: listName,
                    query: word,
                },
            ],
        }),
        LONGEST_WAIT_MS,
    );
    const [{ hits }] = Answer.parse(answer).results;
    return hits.map(({ group, objectID }) => ({ group, id: objectID }));
}

export function searchAlgolia(
    list: ListAtAlgolia,
    word: string,
    kinds: readonly ListGroup[],
): Promise<FoundDocument[]> {
    return keep(
        {
            name: ['search', list.appId, list.listName, word, ...kinds],
            seconds: KEPT_SECONDS,
        },
        () => askAlgolia(list, word, kinds),
    );
}
