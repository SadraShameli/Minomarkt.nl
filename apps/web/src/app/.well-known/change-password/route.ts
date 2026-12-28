import { NextResponse } from 'next/server';

import { environment } from '~/environment';
import { routes } from '~/lib/routes';

export function GET(): NextResponse {
    return NextResponse.redirect(
        new URL(routes.account.details, environment.SITE_ADDRESS),
        307,
    );
}
