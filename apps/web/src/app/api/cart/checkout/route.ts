import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { NextRequest } from 'next/server';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { loadCheckout } from '~/features/cart/server/load-cart';
import { readPassCode } from '~/features/pickup-status/pass-cookie';
import { PAGE_PERSON } from '~/lib/page-person';
import { forOwner } from '~/server/owner-of-page';
import { readCurrentStatus } from '~/server/shop';

export async function GET({ headers }: NextRequest): Promise<Response> {
    const [{ loaded, pickup }, status] = await Promise.all([
        forOwner(headers.get(PAGE_PERSON), loadCheckout),
        readPassCode().then(readCurrentStatus),
    ]);
    const { kept, problem } = loaded;
    if (kept === undefined) {
        return refuse(problem ?? { code: ProblemCode.Busy, values: {} });
    }
    if (isProblem(status)) {
        return refuse(status);
    }
    const { orderingOn, reopensAt } = status;
    return Response.json(
        {
            cart: { kept, problem },
            closed: orderingOn ? null : { reopensAt },
            pickup,
        },
        { headers: NEVER_KEPT },
    );
}
