import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { NextRequest } from 'next/server';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { readCartId } from '~/features/cart/server/cart-cookie';
import { PAGE_PERSON } from '~/lib/page-person';
import { forOwner } from '~/server/owner-of-page';
import { readPickup } from '~/server/shop';

export async function GET({ headers }: NextRequest): Promise<Response> {
    const cartId = await readCartId();
    const pickup =
        cartId === null
            ? ({ code: ProblemCode.CartEmpty, values: {} } as const)
            : await forOwner(headers.get(PAGE_PERSON), () =>
                  readPickup(cartId),
              );
    return isProblem(pickup)
        ? refuse(pickup)
        : Response.json(pickup, { headers: NEVER_KEPT });
}
