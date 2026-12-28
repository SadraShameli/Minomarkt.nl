import type { LiteClient } from 'algoliasearch/lite';
import type { InstantSearchProps } from 'react-instantsearch';
import * as z from 'zod/mini';

import { documentLocale } from '~/lib/i18n/document-locale';
import { inTime } from '~/lib/in-time';
import { currentQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';

import {
    askFallback,
    type FallbackAnswer,
    type SearchHit,
} from './fallback-action';
import type { ListAtAlgolia } from './server/search-algolia';

export const HITS_IN_FIELD = 8;
export const MARK_START = '__ais-highlight__';
export const MARK_END = '__/ais-highlight__';

const LONGEST_WAIT_MS = 2000;
const SIGN_THAT_COUNTS = /[\p{Letter}\p{Number}]/u;
const LETTERS_AND_NUMBERS = /[\p{Letter}\p{Mark}\p{Number}]+/gu;
const SHOWN_FIELDS = ['title', 'group', 'excerpt', 'url', 'image'];

const Requests = z.array(
    z.object({
        params: z.prefault(
            z.object({
                hitsPerPage: z._default(z.number(), HITS_IN_FIELD),
                query: z._default(z.string(), ''),
            }),
            {},
        ),
    }),
);

interface Question {
    readonly hitsPerPage: number;
    readonly query: string;
}

type SearchClient = NonNullable<InstantSearchProps['searchClient']>;
type Answer = Awaited<ReturnType<LiteClient['searchForHits']>>['results'][0];

interface SearchClientSettings {
    readonly list: ListAtAlgolia | null;
    readonly readVisitorToken: () => string | null;
}

function markedTitle(title: string, query: string): string {
    const words = query.match(LETTERS_AND_NUMBERS) ?? [];
    return words.length === 0
        ? title
        : title.replaceAll(
              new RegExp(`(?:${words.join('|')})`, 'giu'),
              (found) => `${MARK_START}${found}${MARK_END}`,
          );
}

function answerOf(
    { hitsPerPage, query }: Question,
    hits: readonly SearchHit[],
): Answer {
    return {
        hits: hits.map((hit) => ({
            ...hit,
            _highlightResult: {
                title: {
                    matchedWords: [],
                    matchLevel: 'none',
                    value: markedTitle(hit.title, query),
                },
            },
        })),
        hitsPerPage,
        nbHits: hits.length,
        nbPages: 1,
        page: 0,
        params: '',
        processingTimeMS: 0,
        query,
    };
}

async function askAlgolia(
    { appId, listName, searchKey }: ListAtAlgolia,
    { hitsPerPage, query }: Question,
    visitorToken: string | null,
): Promise<Answer> {
    const { liteClient } = await import('algoliasearch/lite');
    const isCounted = visitorToken !== null;
    const { results } = await liteClient(appId, searchKey).searchForHits({
        requests: [
            {
                analytics: isCounted,
                attributesToHighlight: ['title'],
                attributesToRetrieve: SHOWN_FIELDS,
                clickAnalytics: isCounted,
                highlightPostTag: MARK_END,
                highlightPreTag: MARK_START,
                hitsPerPage,
                indexName: listName,
                query,
                ...(isCounted && { userToken: visitorToken }),
            },
        ],
    });
    const [answer] = results;
    if (answer === undefined) {
        throw new Error('Algolia gave an empty answer.');
    }
    return { ...answer, index: listName };
}

export function makeSearchClient({
    list: firstList,
    readVisitorToken,
}: SearchClientSettings): SearchClient {
    let list = firstList;

    async function askOurselves(question: Question): Promise<Answer> {
        const answer: FallbackAnswer = await askFallback({
            most: question.hitsPerPage,
            word: question.query,
        });
        list = answer.list;
        if (answer.hits === null) {
            throw new Error('No search gave an answer.');
        }
        return answerOf(question, answer.hits);
    }

    async function askAnew(question: Question): Promise<Answer> {
        if (list === null) {
            return askOurselves(question);
        }
        try {
            return await inTime(
                askAlgolia(list, question, readVisitorToken()),
                LONGEST_WAIT_MS,
            );
        } catch {
            return askOurselves(question);
        }
    }

    async function ask(question: Question): Promise<Answer> {
        const { hitsPerPage, query } = question;
        return SIGN_THAT_COUNTS.test(query)
            ? currentQueryClient().fetchQuery({
                  queryFn: () => askAnew(question),
                  queryKey: queryKeys.suggestions(
                      query,
                      hitsPerPage,
                      documentLocale(),
                  ),
              })
            : answerOf(question, []);
    }

    return {
        search: async (requests: unknown) => ({
            results: await Promise.all(
                Requests.parse(requests).map(({ params }) => ask(params)),
            ),
        }),
    } as SearchClient;
}
