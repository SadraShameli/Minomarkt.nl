import type { ContentPlace } from '@minomarkt/shared/values/content-place';
import { type NextRequest, NextResponse } from 'next/server';
import * as z from 'zod';

import { STAFF_SESSION, STAFF_STATE } from '~/content/sign-in/cookies';
import { exchangeCode } from '~/content/sign-in/medusa-staff';
import { addressOfPlace, placeOf } from '~/content/sign-in/place';
import { readState } from '~/content/sign-in/return-path';
import { routes } from '~/lib/routes';

const Return = z.object({
    code: z.string().min(1).max(200),
    state: z.string().regex(/^[\w-]{43}$/),
});

const REFUSED_PAGE = `<!doctype html>
<html lang="nl">
<head><meta charset="utf-8"><title>Inloggen is niet gelukt</title></head>
<body>
<h1>Inloggen is niet gelukt</h1>
<p>De link is al gebruikt of te oud. <a href="${routes.staff.start}">Probeer het opnieuw</a>.</p>
</body>
</html>
`;

async function readHandle(
    request: NextRequest,
    state: string | undefined,
): Promise<string | null> {
    const given = Return.safeParse(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!given.success || given.data.state !== state) {
        return null;
    }
    return exchangeCode(
        given.data.code,
        given.data.state,
        placeOf(request.headers),
    );
}

function refuse(): NextResponse {
    return new NextResponse(REFUSED_PAGE, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
        status: 401,
    });
}

function letIn(
    handle: string,
    path: string,
    place: ContentPlace,
): NextResponse {
    const response = NextResponse.redirect(
        new URL(path, addressOfPlace(place)),
        303,
    );
    response.cookies.set({ ...STAFF_SESSION, value: handle });
    return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
    const { path, state } = readState(
        request.cookies.get(STAFF_STATE.name)?.value,
    );
    const handle = await readHandle(request, state);
    const response =
        handle === null
            ? refuse()
            : letIn(handle, path, placeOf(request.headers));
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    response.cookies.set({ ...STAFF_STATE, maxAge: 0, value: '' });
    return response;
}
