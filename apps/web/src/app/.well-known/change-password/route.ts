import { connection, NextResponse } from 'next/server';

import { environment } from '~/environment';
import { routes } from '~/lib/routes';

export async function GET(): Promise<NextResponse> {
    await connection();
    return NextResponse.redirect(
        new URL(routes.account.details, environment.SITE_ADDRESS),
        307,
    );
}
