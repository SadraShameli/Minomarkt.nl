import type { NextRequest, NextResponse } from 'next/server';

import { readWelcomePage } from '~/features/addresses';
import { isPersonOpeningPage } from '~/lib/requests';
import { SIGNED_IN_MARKER } from '~/lib/signed-in-marker';

import { newVisit, VISIT_COOKIE } from './visit-cookie';

export function keepWelcomeVisit(
    request: NextRequest,
    response: NextResponse,
): void {
    if (!response.ok || !isPersonOpeningPage(request)) {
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
