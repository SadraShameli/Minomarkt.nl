import { isProblem } from '@minomarkt/shared/shapes/answers';
import { ItemsNowQuestion } from '@minomarkt/shared/shapes/catalogue';
import type { NextRequest } from 'next/server';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { readItemsNow, readMenuNow } from '~/server/shop';

const WRONG_QUESTION = 400;

export async function GET({
    nextUrl: { searchParams },
}: NextRequest): Promise<Response> {
    const ids = searchParams.get('ids');
    const question = ItemsNowQuestion.safeParse({ ids });
    if (ids !== null && !question.success) {
        return new Response(null, {
            headers: NEVER_KEPT,
            status: WRONG_QUESTION,
        });
    }
    const answer = await (question.success
        ? readItemsNow(question.data.ids)
        : readMenuNow());
    return isProblem(answer)
        ? refuse(answer)
        : Response.json(answer, { headers: NEVER_KEPT });
}
