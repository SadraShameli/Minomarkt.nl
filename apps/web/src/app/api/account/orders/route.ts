import type { NextRequest } from 'next/server';

import { answerOwner } from '~/app/api/account/for-owner';
import { askedOrders } from '~/features/account/orders/order-search';
import { readShownOrders } from '~/features/account/orders/read-orders';

export async function GET(request: NextRequest): Promise<Response> {
    const question = askedOrders(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    return answerOwner(request, () => readShownOrders(question));
}
