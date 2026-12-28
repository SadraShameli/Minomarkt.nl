import { isProblem } from '@minomarkt/shared/shapes/answers';
import { MenuNowQuestion } from '@minomarkt/shared/shapes/catalogue';
import type { NextRequest } from 'next/server';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { readMenuNow } from '~/server/shop';

const WRONG_QUESTION = 400;

export async function GET({ nextUrl }: NextRequest): Promise<Response> {
    const question = MenuNowQuestion.safeParse({
        ids: nextUrl.searchParams.get('ids'),
    });
    if (!question.success) {
        return new Response(null, {
            headers: NEVER_KEPT,
            status: WRONG_QUESTION,
        });
    }
    const answer = await readMenuNow(question.data.ids);
    return isProblem(answer)
        ? refuse(answer)
        : Response.json(answer, { headers: NEVER_KEPT });
}
