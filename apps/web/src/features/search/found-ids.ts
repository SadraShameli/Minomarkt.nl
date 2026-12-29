import { Id } from '@minomarkt/shared/shapes/basics';
import { ListGroup } from '@minomarkt/shared/values/search';
import * as z from 'zod';

import { Parameter } from '~/lib/parameters';
import { askSite } from '~/lib/query/ask-site';
import { apiRoutes } from '~/lib/routes';

const LONGEST_WORD = 100;

export const FoundIdsQuestion = z.object({
    group: z.enum([ListGroup.Articles, ListGroup.Dishes]),
    word: z.string().trim().min(1).max(LONGEST_WORD),
});
export type FoundIdsQuestion = z.infer<typeof FoundIdsQuestion>;

export const FoundIds = z.object({ ids: z.array(Id) });
export type FoundIds = z.infer<typeof FoundIds>;

export function askFoundIds(
    { group, word }: FoundIdsQuestion,
    signal: AbortSignal,
): Promise<FoundIds> {
    const question = new URLSearchParams({
        [Parameter.Kind]: group,
        [Parameter.Word]: word,
    });
    return askSite(`${apiRoutes.foundIds}?${question}`, FoundIds, signal);
}
