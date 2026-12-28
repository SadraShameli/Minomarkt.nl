import { ProblemCode } from '@minomarkt/shared/problems';
import type { NextRequest } from 'next/server';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { readCartAgain } from '~/features/cart/server/cart-calls';
import { PAGE_PERSON } from '~/lib/page-person';
import { forOwner } from '~/server/owner-of-page';

export async function GET({ headers }: NextRequest): Promise<Response> {
    const { kept, problem } = await forOwner(
        headers.get(PAGE_PERSON),
        readCartAgain,
    );
    return kept === undefined
        ? refuse(problem ?? { code: ProblemCode.Busy, values: {} })
        : Response.json({ kept, problem }, { headers: NEVER_KEPT });
}
