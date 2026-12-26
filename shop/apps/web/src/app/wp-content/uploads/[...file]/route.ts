import { type NextRequest, NextResponse } from 'next/server';

import { environment } from '~/environment';
import { findOldPhoto } from '~/features/addresses/old-photo';
import { readOldPhoto } from '~/server/content';

export async function GET(request: NextRequest): Promise<NextResponse> {
    const photo = await findOldPhoto(
        decodeURIComponent(request.nextUrl.pathname),
        readOldPhoto,
    );
    return photo === null
        ? new NextResponse(null, { status: 404 })
        : NextResponse.redirect(
              new URL(photo.address, environment.SITE_ADDRESS),
              308,
          );
}
