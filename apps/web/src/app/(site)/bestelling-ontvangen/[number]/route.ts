import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';

interface OldAddress {
    readonly params: Promise<{ readonly number: string }>;
}

const ORDER_NUMBER = /^\d{1,12}$/;

const PRIVATE_HEADERS = {
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
} as const;

export async function GET(
    request: NextRequest,
    { params }: OldAddress,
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
