import {
    type NextRequest,
    type NextResponse,
    userAgent,
} from 'next/server';

import { readWelcomePage } from '~/features/addresses';
import { SIGNED_IN_MARKER } from '~/lib/signed-in-marker';

import { newVisit, VISIT_COOKIE } from './visit-cookie';

const LOADED_AHEAD = /prefetch|prerender/i;
const AHEAD_HEADERS = ['sec-purpose', 'purpose', 'x-moz'] as const;

function isLoadedAhead({ headers }: NextRequest): boolean {
    return AHEAD_HEADERS.some((name) =>
        LOADED_AHEAD.test(headers.get(name) ?? ''),
    );
}

function opensPage({ headers, method }: NextRequest): boolean {
    return (
        method === 'GET' &&
        (headers.get('accept') ?? '').includes('text/html')
    );
}

export function keepWelcomeVisit(
    request: NextRequest,
    response: NextResponse,
): void {
    if (
        !response.ok ||
        !opensPage(request) ||
        isLoadedAhead(request) ||
        userAgent(request).isBot
    ) {
        return;
    }
    const page = readWelcomePage();
    if (page?.address !== new URL(request.url).pathname) {
        return;
    }
    const { secondsKept, value } = newVisit(
        page.days,
        request.cookies.has(SIGNED_IN_MARKER),
    );
    response.cookies.set({
        maxAge: secondsKept,
        name: VISIT_COOKIE,
        path: '/',
        sameSite: 'lax',
        secure: true,
        value,
    });
}
