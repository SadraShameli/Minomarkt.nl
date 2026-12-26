import type { NextRequest } from 'next/server';

import { sendToPassword } from '~/features/account/frame/old-addresses';

export function GET({ nextUrl }: NextRequest): Response {
    return sendToPassword(nextUrl.searchParams);
}
