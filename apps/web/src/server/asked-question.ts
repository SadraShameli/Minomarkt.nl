import 'server-only';

import { connection } from 'next/server';
import type { SearchParams } from 'nuqs/server';

import { isSameForEverybody, parametersOf } from '~/lib/list-question';

export async function askedQuestion(
    params: Promise<{ readonly question: string }>,
): Promise<SearchParams> {
    const question = decodeURIComponent((await params).question);
    if (!isSameForEverybody(question)) {
        await connection();
    }
    return parametersOf(question);
}
