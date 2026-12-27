import type { NextRequest } from 'next/server';

import { sendToOrderAgain } from '~/features/account/frame/old-addresses';

export function GET({ nextUrl }: NextRequest): Response {
    return sendToOrderAgain(nextUrl.searchParams);
}
