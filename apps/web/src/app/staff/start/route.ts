import { randomBytes } from 'node:crypto';

import { connection, type NextRequest, NextResponse } from 'next/server';

import { STAFF_STATE } from '~/content/sign-in/cookies';
import { placeOf } from '~/content/sign-in/place';
import { keepState, readReturnPath } from '~/content/sign-in/return-path';
import { environment } from '~/environment';

export async function GET({
    headers,
    nextUrl,
}: NextRequest): Promise<NextResponse> {
    await connection();
    const path = readReturnPath(nextUrl.searchParams.get('return'));
    const state = randomBytes(32).toString('base64url');
    const response = NextResponse.redirect(
        new URL(
            `/app/inhoud/${state}~${placeOf(headers)}`,
            environment.DASHBOARD_ADDRESS,
        ),
        303,
    );
    response.headers.set('Cache-Control', 'no-store');
    response.cookies.set({ ...STAFF_STATE, value: keepState(state, path) });
    return response;
}
