import { NextResponse } from 'next/server';

import { environment } from '~/environment';

const PASSWORD_PAGE = '/account/bewerken/';

export function GET(): NextResponse {
    return NextResponse.redirect(
        new URL(PASSWORD_PAGE, environment.SITE_ADDRESS),
        307,
    );
}
