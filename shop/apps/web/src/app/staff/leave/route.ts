import { type NextRequest, NextResponse } from 'next/server';

import { STAFF_SESSION } from '~/content/sign-in/cookies';
import { comesFromOwnSite } from '~/content/sign-in/own-origin';
import { environment } from '~/environment';

export function POST(request: NextRequest): NextResponse {
    if (!comesFromOwnSite(request.headers, request.method)) {
        return new NextResponse(null, { status: 403 });
    }
    const response = NextResponse.redirect(
        new URL('/app', environment.DASHBOARD_ADDRESS),
        303,
    );
    response.cookies.set({ ...STAFF_SESSION, maxAge: 0, value: '' });
    return response;
}
