import type { NextRequest } from 'next/server';

import { NEVER_KEPT } from '~/app/api/requests/refuse';
import { FoundIds, FoundIdsQuestion } from '~/features/search/found-ids';
import { searchSite } from '~/features/search/server';
import { Parameter } from '~/lib/parameters';

const NO_ANSWER = 503;
const WRONG_QUESTION = 400;

export async function GET({
    nextUrl: { searchParams },
}: NextRequest): Promise<Response> {
    const question = FoundIdsQuestion.safeParse({
        group: searchParams.get(Parameter.Kind),
        word: searchParams.get(Parameter.Word),
    });
    if (!question.success) {
        return new Response(null, {
            headers: NEVER_KEPT,
            status: WRONG_QUESTION,
        });
    }
    const { group, word } = question.data;
    const found = await searchSite(word, [group]);
    return found === null
        ? new Response(null, { headers: NEVER_KEPT, status: NO_ANSWER })
        : Response.json(
              FoundIds.parse({
                  ids: [...found.dishIds, ...found.articleIds],
              }),
              { headers: NEVER_KEPT },
          );
}
