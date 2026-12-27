import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';
import { PRIVATE_HEADERS } from '~/lib/requests';

const ORDER_NUMBER = /^\d{1,12}$/;

export async function GET(
    request: NextRequest,
    { params }: RouteContext<'/bestelling-ontvangen/[number]'>,
): Promise<NextResponse> {
    const { number } = await params;
    if (!ORDER_NUMBER.test(number)) {
        return new NextResponse(null, {
            headers: PRIVATE_HEADERS,
            status: 404,
        });
    }
    const target = new URL(
        `/afrekenen/order-received/${number}/`,
        environment.SITE_ADDRESS,
    );
    const key = request.nextUrl.searchParams.get('key');
    if (key) {
        target.searchParams.set('key', key);
    }
    return NextResponse.redirect(target, {
        headers: PRIVATE_HEADERS,
        status: 308,
    });
}
