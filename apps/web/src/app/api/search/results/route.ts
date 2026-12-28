import type { NextRequest } from 'next/server';

import { NEVER_KEPT } from '~/app/api/requests/refuse';
import { askedSearch } from '~/features/search/page/search-address';
import { SearchResults } from '~/features/search/search-results';
import { countAfterwards, readSearchResults } from '~/features/search/server';
import { Parameter } from '~/lib/parameters';

const NO_ANSWER = 503;
const WRONG_QUESTION = 400;

export async function GET({
    nextUrl: { searchParams },
}: NextRequest): Promise<Response> {
    const { word } = askedSearch({
        [Parameter.Word]: searchParams.get(Parameter.Word) ?? '',
    });
    if (word === '') {
        return new Response(null, {
            headers: NEVER_KEPT,
            status: WRONG_QUESTION,
        });
    }
    const results = await readSearchResults(word);
    if (results === null) {
        return new Response(null, { headers: NEVER_KEPT, status: NO_ANSWER });
    }
    countAfterwards(word, results);
    return Response.json(SearchResults.parse(results), {
        headers: NEVER_KEPT,
    });
}
