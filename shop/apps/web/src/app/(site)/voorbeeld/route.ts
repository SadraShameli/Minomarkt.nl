import { isProblem } from '@minomarkt/shared/shapes/answers';
import { type NextRequest, NextResponse } from 'next/server';

import { LinkKind } from '~/content/fields/link';
import { environment } from '~/environment';
import { addressOf } from '~/server/content-address';
import { Preview, startPreview } from '~/server/preview';
import { readDish, readPackage } from '~/server/shop';

const HEADERS = {
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
} as const;

export async function GET(request: NextRequest): Promise<NextResponse> {
    const preview = Preview.safeParse(
        Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!preview.success) {
        return new NextResponse(null, { headers: HEADERS, status: 404 });
    }
    const { address, code, kind } = preview.data;
    const answer = await (kind === LinkKind.Dish
        ? readDish(address, code)
        : readPackage(address, code));
    if (isProblem(answer)) {
        return new NextResponse(null, { headers: HEADERS, status: 404 });
    }
    await startPreview(preview.data);
    return NextResponse.redirect(
        new URL(addressOf(kind, address), environment.SITE_ADDRESS),
        { headers: HEADERS, status: 303 },
    );
}
