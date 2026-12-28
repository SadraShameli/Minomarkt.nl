import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { NextRequest } from 'next/server';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { AgainItems } from '~/features/order-again/again-shape';
import { readAgainItems } from '~/features/order-again/server/again-items';
import { PAGE_PERSON } from '~/lib/page-person';
import { Parameter } from '~/lib/parameters';
import { forOwner } from '~/server/owner-of-page';

export async function GET(
    { headers, nextUrl: { searchParams } }: NextRequest,
    { params }: RouteContext<'/api/orders/[number]/again'>,
): Promise<Response> {
    const { number } = await params;
    const items = await forOwner(headers.get(PAGE_PERSON), () =>
        readAgainItems({ key: searchParams.get(Parameter.Key), number }),
    );
    return isProblem(items)
        ? refuse(items)
        : Response.json(AgainItems.parse({ items }), { headers: NEVER_KEPT });
}
