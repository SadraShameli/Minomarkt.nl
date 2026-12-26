import { randomBytes } from 'node:crypto';

import { NextResponse } from 'next/server';

import { STAFF_STATE } from '~/content/sign-in/cookies';
import { environment } from '~/environment';

export const dynamic = 'force-dynamic';

export function GET(): NextResponse {
    const state = randomBytes(32).toString('base64url');
    const response = NextResponse.redirect(
        new URL(`/app/inhoud/${state}`, environment.DASHBOARD_ADDRESS),
        303,
    );
    response.headers.set('Cache-Control', 'no-store');
    response.cookies.set({ ...STAFF_STATE, value: state });
    return response;
}
